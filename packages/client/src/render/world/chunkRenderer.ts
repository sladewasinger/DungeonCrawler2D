/** Streams visible chunk bitmaps, elevated 3/4 strips, animated lights, and Y-sorted actors. */
import { FOREST_LIGHT_STYLE } from "@dc2d/content";
import { type InteriorId } from "@dc2d/contracts";
import {
  CHUNK_SIZE, PropKind, TILE_PX, WorldChunkCache, chunkKey, isHavenholdCityChunk, worldToChunkCoord,
  type PlayerSnapshot, type PointLightSpec, type WorldEntitySnapshot,
} from "@dc2d/engine";
import { Sprite } from "pixi.js";
import { EntityRenderer } from "../combat/entitySprites.js";
import type { ShadowCaster } from "../shaders/castShadows.js";
import type { PropTextureSet } from "../textures/propTextures.js";
import type { TerrainTileAtlas } from "../textures/terrainTextures.js";
import {
  destroyGoldenBuildings, mountChunkGoldenBuildings, setGoldenBuildingsVisible, stepGoldenBuildings,
} from "./city/cityBuildingLayer.js";
import {
  collectDressingNightLights, destroyChunkGoldenDressing, mountChunkGoldenDressing,
  setChunkGoldenDressingVisible, stepChunkGoldenDressing,
} from "./city/cityDressingLayer.js";
import type { FountainFxEntry } from "./city/fountainWaterFx.js";
import { mountInteriorFurnishings } from "./city/interiorFurnishingLayer.js";
import { mountInteriorShell } from "./city/interiorShellLayer.js";
import { animateChunkPropsAndFoliage, mountChunkProp, type MountedChunk, type MountedPropEntry, type WorldLayers } from "./chunkProps.js";
import { ELEVATION_LIFT_PX, bakeElevatedChunkRows, playerVisualElevation } from "./cliffStrips.js";
import { PlayerView } from "./player/playerSprite.js";
import { playerLanternSocketWorldPos } from "./sceneHelpers.js";
import { buildChunkTilemapMeshes } from "./tileBuilder.js";

export interface TileBounds { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number }

/** Pad chunk visibility tests by 14 tiles so tall building north roofs in cy+1 never pop out at chunk edges. */
export const CHUNK_VISUAL_CULL_PAD_TILES = 14;

const overlapsBounds = (q: { readonly x: number; readonly y: number; readonly b: TileBounds; readonly pad: number }): boolean =>
  q.x >= q.b.minX - q.pad && q.x <= q.b.maxX + q.pad && q.y >= q.b.minY - q.pad && q.y <= q.b.maxY + q.pad;

function chunkOverlapsBounds(q: { readonly cx: number; readonly cy: number; readonly b: TileBounds; readonly pad: number }): boolean {
  const minTx = q.cx * CHUNK_SIZE;
  const minTy = q.cy * CHUNK_SIZE;
  return minTx + CHUNK_SIZE >= q.b.minX - q.pad && minTx <= q.b.maxX + q.pad
    && minTy + CHUNK_SIZE >= q.b.minY - q.pad && minTy <= q.b.maxY + q.pad;
}

export function isChunkInVisualBounds(cx: number, cy: number, vb: TileBounds | undefined): boolean {
  return !vb || chunkOverlapsBounds({ cx, cy, b: vb, pad: CHUNK_VISUAL_CULL_PAD_TILES });
}

function appendVisibleChunkLights(chunk: MountedChunk, vb: TileBounds | undefined, out: { readonly lights: PointLightSpec[]; readonly campfires: PointLightSpec[] }): void {
  if (vb && !chunkOverlapsBounds({ cx: chunk.cx, cy: chunk.cy, b: vb, pad: 10 })) return;
  for (const light of chunk.lights) {
    out.lights.push(light);
    if (light.kind === "campfire") out.campfires.push(light);
  }
}

function appendVisibleChunkCasters(chunk: MountedChunk, vb: TileBounds | undefined, casters: ShadowCaster[]): void {
  for (const c of chunk.casters) {
    if (!vb || overlapsBounds({ x: c.x, y: c.y, b: vb, pad: 3 })) casters.push(c);
  }
}

function setChunkExtrasVisible(chunk: MountedChunk, visible: boolean): void {
  if (chunk.goldenBuildings) setGoldenBuildingsVisible(chunk.goldenBuildings, visible);
  if (chunk.goldenDressing) setChunkGoldenDressingVisible(chunk.goldenDressing, visible);
  if (chunk.interiorShell) chunk.interiorShell.sprite.visible = visible;
  for (const fx of chunk.fountainFx ?? []) fx.gfx.visible = visible;
  chunk.interiorFurnishings?.setVisible(visible);
}
function destroyChunkExtras(entry: MountedChunk): void {
  if (entry.goldenBuildings) destroyGoldenBuildings(entry.goldenBuildings);
  if (entry.goldenDressing) destroyChunkGoldenDressing(entry.goldenDressing);
  for (const fx of entry.fountainFx ?? []) fx.gfx.destroy();
  entry.interiorShell?.destroy(); entry.interiorFurnishings?.destroy();
}

export class ChunkRenderer {
  private readonly mounted = new Map<string, MountedChunk>();
  private readonly chunkVisible = new Map<string, boolean>();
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
  findMountedProp(propId: string): MountedPropEntry | undefined {
    for (const chunk of this.mounted.values()) { const hit = chunk.propSprites.get(propId); if (hit) return hit; }
    return undefined;
  }

  findPlayerView(id: string): PlayerView | undefined { return this.playerViews.get(id); }

  clearAllChunks(): void { for (const entry of Array.from(this.mounted.values())) this.unmountChunk(entry); }

  syncVisibleChunks(cache: WorldChunkCache, focus: { readonly x: number; readonly y: number; readonly radius: number }): void {
    const zKey = `${cache.worldSeed}:${cache.zoneId ?? "overworld"}`;
    if (zKey !== this.activeZoneKey) { this.activeZoneKey = zKey; this.clearAllChunks(); }
    const centerCx = worldToChunkCoord(Math.floor(focus.x)); const centerCy = worldToChunkCoord(Math.floor(focus.y));
    const needed = new Set<string>();
    for (let dy = -focus.radius; dy <= focus.radius; dy++) this.syncChunkRow({ cache, centerCx, cy: centerCy + dy, radius: focus.radius, needed });
    for (const entry of this.mounted.values()) if (!needed.has(entry.key)) this.unmountChunk(entry);
  }

  private syncChunkRow(input: {
    readonly cache: WorldChunkCache; readonly centerCx: number; readonly cy: number; readonly radius: number; readonly needed: Set<string>;
  }): void {
    for (let dx = -input.radius; dx <= input.radius; dx++) {
      const cx = input.centerCx + dx;
      const key = chunkKey(cx, input.cy);
      input.needed.add(key);
      const prev = this.mounted.get(key);
      if (prev && (prev.revision ?? 0) !== input.cache.chunkRevision(cx, input.cy)) this.unmountChunk(prev);
      if (!this.mounted.has(key)) this.mountChunk(input.cache, { key, cx, cy: input.cy });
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

  private mountStripsAndProps(cache: WorldChunkCache, loc: { readonly cx: number; readonly cy: number }, target: {
    readonly grassSprites: { sprite: Sprite; wx: number; wy: number }[]; readonly ysortSprites: Sprite[];
    readonly canopySprites: { sprite: Sprite; wx: number; wy: number }[]; readonly animatedProps: { sprite: Sprite; kind: PropKind; phase: number }[];
    readonly fountainFx: FountainFxEntry[];
    readonly propSprites: Map<string, MountedPropEntry>; readonly casters: ShadowCaster[];
  }): void {
    for (const strip of bakeElevatedChunkRows(cache, this.atlases.terrain, loc)) {
      const sp = new Sprite(strip.texture);
      sp.scale.set(strip.scale); sp.position.set(strip.x, strip.y); sp.zIndex = strip.zIndex;
      this.layers.ysort.addChild(sp); this.cliffSprites.add(sp); target.ysortSprites.push(sp);
    }
    const hideWall = Boolean(cache.zoneId?.startsWith("interior:"));
    for (const prop of cache.getChunk(loc.cx, loc.cy).props) {
      if (!hideWall || prop.kind !== PropKind.BuildingWall) mountChunkProp({ prop, layers: this.layers, propsAtlas: this.atlases.props, target, cache });
    }
  }

  private mountTownOrInterior(cache: WorldChunkCache, loc: { readonly cx: number; readonly cy: number }) {
    const inTown = cache.zoneId === "overworld" && cache.getFloorNumber() === 1 && isHavenholdCityChunk(loc.cx, loc.cy);
    if (inTown) {
      return {
        goldenBuildings: mountChunkGoldenBuildings(loc.cx, loc.cy, this.layers),
        goldenDressing: mountChunkGoldenDressing(loc.cx, loc.cy, this.layers),
      };
    }
    const isInt = Boolean(cache.zoneId?.startsWith("interior:")) && loc.cx === 0 && loc.cy === 0;
    if (!isInt) return {};
    const intId = cache.zoneId as InteriorId;
    return { interiorShell: mountInteriorShell(intId, this.layers), interiorFurnishings: mountInteriorFurnishings(intId, this.layers) };
  }

  private mountChunk(cache: WorldChunkCache, loc: { readonly key: string; readonly cx: number; readonly cy: number }): void {
    const chunk = cache.getChunk(loc.cx, loc.cy);
    const baked = buildChunkTilemapMeshes(cache, this.atlases.terrain, loc);
    const px = loc.cx * CHUNK_SIZE * TILE_PX; const py = loc.cy * CHUNK_SIZE * TILE_PX;
    baked.ground.mesh.zIndex = -1000;
    baked.ground.mesh.position.set(px, py); this.layers.ground.addChild(baked.ground.mesh);
    if (baked.water) { baked.water.mesh.position.set(px, py); this.layers.water.addChild(baked.water.mesh); }
    const target = { grassSprites: [] as { sprite: Sprite; wx: number; wy: number }[], ysortSprites: [] as Sprite[], canopySprites: [] as { sprite: Sprite; wx: number; wy: number }[], animatedProps: [] as { sprite: Sprite; kind: PropKind; phase: number }[], fountainFx: [] as FountainFxEntry[], propSprites: new Map<string, MountedPropEntry>(), casters: [] as ShadowCaster[] };
    this.mountStripsAndProps(cache, loc, target);
    this.mounted.set(loc.key, { key: loc.key, cx: loc.cx, cy: loc.cy, revision: cache.chunkRevision(loc.cx, loc.cy), ground: baked.ground, water: baked.water, ...target, lights: chunk.lights, ...this.mountTownOrInterior(cache, loc) });
  }

  private unmountChunk(entry: MountedChunk): void {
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
