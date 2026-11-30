/** Streams visible chunk bitmaps, elevated 3/4 strips, animated lights, and Y-sorted actors. */
import { FOREST_LIGHT_STYLE } from "@dc2d/content";
import {
  CHUNK_SIZE, PropKind, TILE_PX, WorldChunkCache, chunkKey, worldToChunkCoord,
  type PlayerSnapshot, type PointLightSpec, type WorldEntitySnapshot,
} from "@dc2d/engine";
import { Sprite } from "pixi.js";
import { EntityRenderer } from "../combat/entitySprites.js";
import type { ShadowCaster } from "../shaders/castShadows.js";
import type { PropTextureSet } from "../textures/propTextures.js";
import type { TerrainTileAtlas } from "../textures/terrainTextures.js";
import { stepGoldenBuildings } from "./city/cityBuildingLayer.js";
import { collectDressingNightLights, stepChunkGoldenDressing } from "./city/cityDressingLayer.js";
import type { FountainFxEntry } from "./city/fountainWaterFx.js";
import {
  appendVisibleChunkCasters, appendVisibleChunkLights, destroyChunkExtras, isChunkInVisualBounds,
  isTownChunkPinned, mountChunkZoneExtras, planVisibleChunkWindow, setChunkExtrasVisible, stepCliffBakeQueue,
  type PendingChunkMount, type PendingCliffJob, type TileBounds,
} from "./city/townWarmup.js";
import { animateChunkPropsAndFoliage, mountChunkProp, type MountedChunk, type MountedPropEntry, type WorldLayers } from "./chunkProps.js";
import { ELEVATION_LIFT_PX, bakeElevatedChunkRows, findChunkMaxVisualElev, playerVisualElevation, type ElevatedRowStrip } from "./cliffStrips.js";
import { PlayerView } from "./player/playerSprite.js";
import { playerLanternSocketWorldPos } from "./sceneHelpers.js";
import { buildChunkTilemapMeshes } from "./tileBuilder.js";

export { isChunkInVisualBounds, type TileBounds };

const MAX_OUTER_CHUNKS_PER_FRAME = 1;
const MAX_UNMOUNTS_PER_FRAME = 1;
const MAX_CLIFF_ROWS_PER_FRAME = 4;

export class ChunkRenderer {
  private readonly mounted = new Map<string, MountedChunk>();
  private readonly chunkVisible = new Map<string, boolean>();
  private readonly pendingCliffs = new Map<string, PendingCliffJob>();
  private readonly playerViews = new Map<string, PlayerView>();
  private readonly cliffSprites = new Set<Sprite>();
  private readonly entities = new EntityRenderer();
  private activeZoneKey = "";

  constructor(
    private readonly layers: WorldLayers,
    private readonly atlases: { readonly terrain: TerrainTileAtlas; readonly props: PropTextureSet },
  ) {}

  mountedCount(): number { return this.mounted.size; }
  propTextureSet(): PropTextureSet { return this.atlases.props; }
  terrainAtlas(): TerrainTileAtlas { return this.atlases.terrain; }
  collectMountedTextures(): readonly import("pixi.js").Texture[] { return Array.from(this.cliffSprites, (s) => s.texture); }
  findMountedProp(propId: string): MountedPropEntry | undefined {
    for (const chunk of this.mounted.values()) { const hit = chunk.propSprites.get(propId); if (hit) return hit; }
    return undefined;
  }

  findPlayerView(id: string): PlayerView | undefined { return this.playerViews.get(id); }

  clearAllChunks(): void {
    this.pendingCliffs.clear();
    for (const entry of Array.from(this.mounted.values())) this.unmountChunk(entry);
  }

  private zoneCacheKey(cache: WorldChunkCache): string { return `${cache.worldSeed}:${cache.zoneId ?? "overworld"}:${cache.getFloorNumber()}`; }

  warmChunk(cache: WorldChunkCache, cx: number, cy: number): boolean {
    const zKey = this.zoneCacheKey(cache);
    if (zKey !== this.activeZoneKey) { this.activeZoneKey = zKey; this.clearAllChunks(); }
    const key = chunkKey(cx, cy);
    const prev = this.mounted.get(key);
    const rev = cache.chunkRevision(cx, cy);
    if (prev && (prev.revision ?? 0) === rev) return false;
    if (prev) this.unmountChunk(prev);
    this.mountChunk(cache, { key, cx, cy }, false);
    const mounted = this.mounted.get(key);
    if (mounted) this.setChunkVisible(mounted, false);
    return true;
  }

  syncVisibleChunks(
    cache: WorldChunkCache,
    focus: { readonly x: number; readonly y: number; readonly radius: number; readonly immediate?: boolean | undefined },
  ): void {
    const zKey = this.zoneCacheKey(cache);
    if (zKey !== this.activeZoneKey) { this.activeZoneKey = zKey; this.clearAllChunks(); }
    const centerCx = worldToChunkCoord(Math.floor(focus.x));
    const centerCy = worldToChunkCoord(Math.floor(focus.y));
    const { needed, pending } = planVisibleChunkWindow({
      cache, centerCx, centerCy, radius: focus.radius,
      isUpToDate: (key, cx, cy) => this.isMountedUpToDate(cache, { key, cx, cy }),
    });
    const immediateAll = Boolean(focus.immediate) || this.mounted.size === 0;
    this.unmountStaleChunks(cache, needed, immediateAll);
    this.mountQueuedChunks(cache, pending, immediateAll);
    if (!immediateAll) {
      stepCliffBakeQueue({
        jobs: this.pendingCliffs, cache, atlas: this.atlases.terrain, maxRows: MAX_CLIFF_ROWS_PER_FRAME,
        getEntry: (key) => this.mounted.get(key),
        addStrip: (key, entry, strip) => this.addCliffStrip({ strip, target: entry.ysortSprites as Sprite[], visible: this.chunkVisible.get(key) ?? true }),
      });
    }
  }

  private unmountStaleChunks(cache: WorldChunkCache, needed: Set<string>, immediateAll: boolean): void {
    let unmounted = 0;
    for (const entry of Array.from(this.mounted.values())) {
      if (needed.has(entry.key) || isTownChunkPinned(cache, entry.cx, entry.cy)) continue;
      this.setChunkVisible(entry, false);
      if (!immediateAll && unmounted >= MAX_UNMOUNTS_PER_FRAME) continue;
      this.unmountChunk(entry);
      unmounted += 1;
    }
  }

  private isMountedUpToDate(cache: WorldChunkCache, loc: { readonly key: string; readonly cx: number; readonly cy: number }): boolean {
    const prev = this.mounted.get(loc.key);
    if (!prev) return false;
    if ((prev.revision ?? 0) === cache.chunkRevision(loc.cx, loc.cy)) return true;
    this.unmountChunk(prev);
    return false;
  }

  private mountQueuedChunks(cache: WorldChunkCache, pending: readonly PendingChunkMount[], mountAll: boolean): void {
    let outerMounted = 0;
    for (const item of pending) {
      if (!mountAll && item.distSq > 0 && outerMounted >= MAX_OUTER_CHUNKS_PER_FRAME) break;
      this.mountChunk(cache, item, !mountAll);
      if (item.distSq > 0) outerMounted += 1;
    }
  }

  syncPlayersAndAtmosphere(input: {
    readonly cache: WorldChunkCache; readonly players: readonly PlayerSnapshot[]; readonly entities?: readonly WorldEntitySnapshot[];
    readonly localPlayerId?: string | undefined; readonly viewBounds?: TileBounds | undefined;
    readonly timeSec: number; readonly dayPhase?: number | undefined; readonly dt?: number | undefined;
    readonly camPx?: { readonly x: number; readonly y: number } | undefined;
  }): { lights: PointLightSpec[]; campfires: PointLightSpec[]; casters: ShadowCaster[] } {
    this.reconcilePlayerViews(input.cache, input.players, input.timeSec);
    const localPlayer = input.localPlayerId ? input.players.find((p) => p.id === input.localPlayerId) : input.players[0];
    this.entities.setLocalPlayer(localPlayer);
    this.entities.sync(this.layers.ysort, input.entities ?? [], input.timeSec);
    const out = { lights: [] as PointLightSpec[], campfires: [] as PointLightSpec[], casters: [] as ShadowCaster[] };
    for (const player of input.players) this.appendPlayerVisuals(player, out);
    for (const entity of input.entities ?? []) this.appendEntityShadow(entity, out.casters);
    for (const chunk of this.mounted.values()) this.appendChunkVisuals(chunk, { ...input, localPlayer }, out);
    return out;
  }

  private appendEntityShadow(entity: WorldEntitySnapshot, casters: ShadowCaster[]): void {
    if (entity.hp <= 0) return;
    const liftTiles = entity.elevation * (ELEVATION_LIFT_PX / TILE_PX);
    casters.push({ x: entity.x, y: entity.y - liftTiles, widthPx: 9, lengthPx: 14 });
  }

  private appendPlayerVisuals(player: PlayerSnapshot, out: { readonly lights: PointLightSpec[]; readonly casters: ShadowCaster[] }): void {
    const liftTiles = player.elevation * (ELEVATION_LIFT_PX / TILE_PX);
    out.casters.push({ x: player.x, y: player.y - liftTiles, widthPx: 10, lengthPx: 16 });
    const glow = player.glowRadiusBonus ?? 0;
    if (!player.torchLit && glow <= 0) return;
    const lanternPos = playerLanternSocketWorldPos(player);
    out.lights.push({
      id: `player:${player.id}`, kind: "torch", x: lanternPos.x, y: lanternPos.y,
      color: player.torchLit ? FOREST_LIGHT_STYLE.playerTorchColor : 0xfde047,
      radiusPx: (player.torchLit ? FOREST_LIGHT_STYLE.playerTorchRadiusPx : 68) + glow,
      intensity: player.torchLit ? 1.05 : 0.88,
    });
  }

  private setChunkVisible(chunk: MountedChunk, visible: boolean): void {
    if (this.chunkVisible.get(chunk.key) === visible) return;
    this.chunkVisible.set(chunk.key, visible);
    chunk.ground.mesh.visible = visible;
    if (chunk.water) chunk.water.mesh.visible = visible;
    for (const s of chunk.grassSprites) s.sprite.visible = visible;
    for (const s of chunk.ysortSprites) s.visible = visible;
    for (const s of chunk.canopySprites) s.sprite.visible = visible;
    setChunkExtrasVisible(chunk, visible);
  }

  private appendChunkVisuals(
    chunk: MountedChunk,
    input: {
      readonly players: readonly PlayerSnapshot[]; readonly localPlayer?: PlayerSnapshot | undefined;
      readonly viewBounds?: TileBounds | undefined; readonly timeSec: number;
      readonly dayPhase?: number | undefined; readonly dt?: number | undefined;
      readonly camPx?: { readonly x: number; readonly y: number } | undefined;
    },
    out: { readonly lights: PointLightSpec[]; readonly campfires: PointLightSpec[]; readonly casters: ShadowCaster[] },
  ): void {
    const vb = input.viewBounds;
    const inView = isChunkInVisualBounds(chunk.cx, chunk.cy, vb);
    this.setChunkVisible(chunk, inView);
    appendVisibleChunkLights(chunk, vb, out);
    const dp = input.dayPhase ?? 0.25;
    if (chunk.goldenDressing) this.stepDressingVisuals({ dressing: chunk.goldenDressing, dp, vb, timeSec: input.timeSec, lights: out.lights });
    if (!inView) return;
    if (chunk.goldenBuildings) this.stepChunkBuildings(chunk, input, dp);
    chunk.interiorFurnishings?.step(input.timeSec, input.camPx);
    appendVisibleChunkCasters(chunk, vb, out.casters);
    animateChunkPropsAndFoliage({ chunk, players: input.players, propsAtlas: this.atlases.props, viewBounds: vb, timeSec: input.timeSec });
  }

  private stepChunkBuildings(chunk: MountedChunk, input: { readonly localPlayer?: PlayerSnapshot | undefined; readonly timeSec: number; readonly dt?: number | undefined }, dp: number): void {
    const playerRoot = input.localPlayer ? this.playerViews.get(input.localPlayer.id)?.root : undefined;
    stepGoldenBuildings({ mounts: chunk.goldenBuildings!, player: input.localPlayer, playerRoot, dayPhase: dp, dt: input.dt ?? 0.016, timeSec: input.timeSec });
  }

  private stepDressingVisuals(opts: { readonly dressing: NonNullable<MountedChunk["goldenDressing"]>; readonly dp: number; readonly vb: TileBounds | undefined; readonly timeSec: number; readonly lights: PointLightSpec[] }): void {
    stepChunkGoldenDressing(opts.dressing, opts.timeSec); collectDressingNightLights({ mount: opts.dressing, dayPhase: opts.dp, viewBounds: opts.vb, lights: opts.lights });
  }

  private reconcilePlayerViews(cache: WorldChunkCache, players: readonly PlayerSnapshot[], timeSec: number): void {
    const activeIds = new Set(players.map((p) => p.id));
    for (const [id, view] of this.playerViews) {
      if (activeIds.has(id)) continue;
      view.root.removeFromParent(); view.dispose(); this.playerViews.delete(id);
    }
    for (const snap of players) {
      let view = this.playerViews.get(snap.id);
      if (!view) { view = new PlayerView(snap); this.playerViews.set(snap.id, view); this.layers.ysort.addChild(view.root); }
      const { visualElev, sortBoost } = playerVisualElevation({ cache, x: snap.x, y: snap.y, baseElev: snap.elevation });
      view.sync({ snap, timeSec, visualElev, sortBoost });
    }
  }

  private addCliffStrip(opts: { readonly strip: ElevatedRowStrip; readonly target: Sprite[]; readonly visible: boolean }): void {
    const sp = new Sprite(opts.strip.texture);
    sp.scale.set(opts.strip.scale); sp.position.set(opts.strip.x, opts.strip.y);
    sp.zIndex = opts.strip.zIndex; sp.visible = opts.visible;
    this.layers.ysort.addChild(sp); this.cliffSprites.add(sp); opts.target.push(sp);
  }

  private mountStripsAndProps(cache: WorldChunkCache, loc: { readonly key: string; readonly cx: number; readonly cy: number; readonly deferCliffs: boolean }, target: {
    readonly grassSprites: { sprite: Sprite; wx: number; wy: number }[]; readonly ysortSprites: Sprite[];
    readonly canopySprites: { sprite: Sprite; wx: number; wy: number }[]; readonly animatedProps: { sprite: Sprite; kind: PropKind; phase: number }[];
    readonly fountainFx: FountainFxEntry[];
    readonly propSprites: Map<string, MountedPropEntry>; readonly casters: ShadowCaster[];
  }): void {
    if (loc.deferCliffs) {
      const maxElev = findChunkMaxVisualElev(cache.getChunk(loc.cx, loc.cy));
      if (maxElev > 0) this.pendingCliffs.set(loc.key, { key: loc.key, cx: loc.cx, cy: loc.cy, maxElev, nextLy: 0 });
    } else {
      for (const strip of bakeElevatedChunkRows(cache, this.atlases.terrain, loc)) {
        this.addCliffStrip({ strip, target: target.ysortSprites, visible: true });
      }
    }
    const hideWall = Boolean(cache.zoneId?.startsWith("interior:"));
    for (const prop of cache.getChunk(loc.cx, loc.cy).props) {
      if (!hideWall || prop.kind !== PropKind.BuildingWall) mountChunkProp({ prop, layers: this.layers, propsAtlas: this.atlases.props, target, cache });
    }
  }

  private mountChunk(cache: WorldChunkCache, loc: { readonly key: string; readonly cx: number; readonly cy: number }, deferCliffs = false): void {
    const chunk = cache.getChunk(loc.cx, loc.cy);
    const baked = buildChunkTilemapMeshes(cache, this.atlases.terrain, loc);
    const px = loc.cx * CHUNK_SIZE * TILE_PX; const py = loc.cy * CHUNK_SIZE * TILE_PX;
    baked.ground.mesh.zIndex = -1000;
    baked.ground.mesh.position.set(px, py); this.layers.ground.addChild(baked.ground.mesh);
    if (baked.water) { baked.water.mesh.position.set(px, py); this.layers.water.addChild(baked.water.mesh); }
    const target = { grassSprites: [] as { sprite: Sprite; wx: number; wy: number }[], ysortSprites: [] as Sprite[], canopySprites: [] as { sprite: Sprite; wx: number; wy: number }[], animatedProps: [] as { sprite: Sprite; kind: PropKind; phase: number }[], fountainFx: [] as FountainFxEntry[], propSprites: new Map<string, MountedPropEntry>(), casters: [] as ShadowCaster[] };
    this.mountStripsAndProps(cache, { ...loc, deferCliffs }, target);
    this.mounted.set(loc.key, { key: loc.key, cx: loc.cx, cy: loc.cy, revision: cache.chunkRevision(loc.cx, loc.cy), ground: baked.ground, water: baked.water, ...target, lights: chunk.lights, ...mountChunkZoneExtras({ cache, cx: loc.cx, cy: loc.cy, layers: this.layers }) });
  }

  private unmountChunk(entry: MountedChunk): void {
    this.pendingCliffs.delete(entry.key);
    entry.ground.dispose(); entry.water?.dispose();
    for (const s of entry.grassSprites) s.sprite.destroy();
    for (const s of entry.ysortSprites) {
      const isCliff = this.cliffSprites.delete(s);
      s.destroy(isCliff ? { texture: true, textureSource: true } : undefined);
    }
    for (const s of entry.canopySprites) s.sprite.destroy();
    destroyChunkExtras(entry);
    this.chunkVisible.delete(entry.key); this.mounted.delete(entry.key);
  }
}
