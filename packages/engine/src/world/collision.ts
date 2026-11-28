/** Deterministic infinite chunk cache and sliding movement collision facade. */
import type { InteriorId } from "@dc2d/contracts";
import { generateFloorChunk } from "./chunkGenerator.js";
import { generateInteriorChunk, type PlacedFurnitureItem } from "./city/interiorLayouts.js";
import { resolveMovement, type MovementQuery, type MovementResult } from "./movementSolver.js";
import { WorldDeltaOverlay, type ChunkWorldDelta, type DepletedPropDelta, type WorldDeltaPatch, type WorldDeltaSnapshot } from "../survival/worldDeltas.js";
import type { PlacedStructureRecord } from "../survival/campBuilding.js";
import { POI_CHEST_OBSTACLE_SHAPE, buildChunkObstacles, pushPropObstacles, type BlockingObstacle } from "./propFootprints.js";
import { GroundKind, chunkKey, worldTileIndex, worldToChunkCoord, worldToLocalCoord, type ChunkPoi, type ChunkProp, type WorldChunk } from "./types.js";

export { resolveMovement };
export type { BlockingObstacle, MovementQuery, MovementResult };

export interface TileLookup { readonly ground: GroundKind; readonly elevation: number; readonly stairs: boolean; }

export interface WorldChunkCacheOptions {
  readonly maxCachedChunks?: number | undefined;
  readonly zoneId?: string | undefined;
  readonly interiorFurniture?: readonly PlacedFurnitureItem[] | undefined;
  readonly floorNumber?: number | undefined;
}

const resolveFloorOpt = (raw: number | undefined): number => Math.max(1, Math.floor(raw ?? 1));

export class WorldChunkCache {
  readonly maxCachedChunks: number;
  readonly zoneId: string;
  private interiorFurniture: readonly PlacedFurnitureItem[];
  private floorNumber: number;
  private readonly chunks = new Map<string, WorldChunk>();
  private readonly deltaOverlay = new WorldDeltaOverlay();
  private readonly customChunkRevisions = new Map<string, number>();
  private lastChunkKey: string | null = null;
  private lastChunk: WorldChunk | null = null;

  constructor(readonly worldSeed: number, options?: WorldChunkCacheOptions) {
    this.maxCachedChunks = Math.max(16, options?.maxCachedChunks ?? 256);
    this.zoneId = options?.zoneId ?? "overworld";
    this.interiorFurniture = options?.interiorFurniture ?? [];
    this.floorNumber = resolveFloorOpt(options?.floorNumber);
  }

  setFloorNumber(floorNumber: number): void {
    const next = Math.max(1, Math.floor(floorNumber));
    if (next === this.floorNumber) return;
    this.floorNumber = next;
    this.clearChunkCache();
  }

  getFloorNumber(): number { return this.floorNumber; }
  hasHavenholdPolygons(): boolean {
    return this.zoneId === "overworld" && this.floorNumber === 1 && this.tileAt === WorldChunkCache.prototype.tileAt;
  }

  private clearChunkCache(): void {
    this.chunks.clear();
    this.lastChunkKey = null;
    this.lastChunk = null;
  }

  setInteriorFurniture(furniture: readonly PlacedFurnitureItem[]): void {
    this.interiorFurniture = furniture;
    this.deleteCachedChunk(chunkKey(0, 0));
  }

  getChunk(cx: number, cy: number): WorldChunk {
    const key = chunkKey(cx, cy);
    if (key === this.lastChunkKey && this.lastChunk) return this.lastChunk;
    const existing = this.chunks.get(key);
    if (existing) {
      this.chunks.delete(key); this.chunks.set(key, existing);
      this.lastChunkKey = key; this.lastChunk = existing;
      return existing;
    }
    const base = this.zoneId.startsWith("interior:")
      ? generateInteriorChunk({ interiorId: this.zoneId as InteriorId, cx, cy, furniture: this.interiorFurniture })
      : generateFloorChunk({ worldSeed: this.worldSeed, cx, cy, floorNumber: this.floorNumber });
    const generated = this.deltaOverlay.applyChunkDeltas(base);
    this.chunks.set(key, generated);
    if (this.chunks.size > this.maxCachedChunks) this.deleteCachedChunk(this.chunks.keys().next().value);
    this.lastChunkKey = key; this.lastChunk = generated;
    return generated;
  }

  private deleteCachedChunk(key: string | null | undefined): void {
    if (!key) return;
    this.chunks.delete(key);
    if (this.lastChunkKey === key) { this.lastChunkKey = null; this.lastChunk = null; }
  }

  tileAt(wx: number, wy: number): TileLookup {
    const tx = Math.floor(wx); const ty = Math.floor(wy);
    const cx = worldToChunkCoord(tx); const cy = worldToChunkCoord(ty);
    const chunk = this.getChunk(cx, cy);
    const idx = worldTileIndex(worldToLocalCoord(tx, cx), worldToLocalCoord(ty, cy));
    return { ground: (chunk.ground[idx] ?? GroundKind.Grass) as GroundKind, elevation: chunk.elevation[idx] ?? 0, stairs: (chunk.stairs[idx] ?? 0) === 1 };
  }

  private collectNear<T>(wx: number, wy: number, pick: (c: WorldChunk) => readonly T[]): readonly T[] {
    const cx = worldToChunkCoord(Math.floor(wx)); const cy = worldToChunkCoord(Math.floor(wy));
    const out: T[] = [];
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) out.push(...pick(this.getChunk(cx + ox, cy + oy)));
    return out;
  }

  propsNear(wx: number, wy: number): readonly ChunkProp[] { return this.collectNear(wx, wy, (c) => c.props); }
  poisNear(wx: number, wy: number): readonly ChunkPoi[] { return this.collectNear(wx, wy, (c) => c.pois); }

  blockingObstaclesNear(wx: number, wy: number): readonly BlockingObstacle[] {
    if (this.propsNear === WorldChunkCache.prototype.propsNear && this.poisNear === WorldChunkCache.prototype.poisNear) {
      return this.collectNear(wx, wy, buildChunkObstacles);
    }
    const out: BlockingObstacle[] = [];
    for (const prop of this.propsNear(wx, wy)) pushPropObstacles(prop, out);
    const s = POI_CHEST_OBSTACLE_SHAPE;
    for (const poi of this.poisNear(wx, wy)) if (poi.hasChest !== false) out.push({ id: `${poi.id}:chest`, x: poi.chestX, y: poi.chestY + s.offsetY, ...s, elevation: poi.elevation });
    return out;
  }

  size(): number { return this.chunks.size; }
  deltaRevision(): number { return this.deltaOverlay.revision; }
  chunkRevision(cx: number, cy: number): number {
    return this.deltaOverlay.chunkRevision(cx, cy) + (this.customChunkRevisions.get(chunkKey(cx, cy)) ?? 0);
  }
  invalidateChunk(cx: number, cy: number): void {
    const key = chunkKey(cx, cy);
    this.deleteCachedChunk(key);
    this.customChunkRevisions.set(key, (this.customChunkRevisions.get(key) ?? 0) + 1);
  }
  invalidateChunks(coords: readonly (readonly [number, number])[]): void {
    for (const [cx, cy] of coords) this.invalidateChunk(cx, cy);
  }
  worldDeltaSnapshot(): WorldDeltaSnapshot { return this.deltaOverlay.toSnapshot(); }
  chunkWorldDelta(cx: number, cy: number): ChunkWorldDelta { return this.deltaOverlay.chunkDeltaFor(cx, cy); }
  applyWorldDeltaPatch(patch: WorldDeltaPatch): void {
    const prevUnlocked = this.deltaOverlay.isStairwellUnlocked();
    for (const k of this.deltaOverlay.applyChunkPatch(patch)) this.deleteCachedChunk(k);
    if (patch.stairwellUnlocked !== undefined && prevUnlocked !== patch.stairwellUnlocked) this.clearChunkCache();
  }
  setDepletedProp(delta: DepletedPropDelta): void { this.deleteCachedChunk(this.deltaOverlay.setDepletedProp(delta)); }
  restoreProp(propId: string): void { this.deleteCachedChunk(this.deltaOverlay.restoreProp(propId)); }
  addPlacedStructure(rec: PlacedStructureRecord): void { this.deleteCachedChunk(this.deltaOverlay.addStructure(rec)); }
  removePlacedStructure(id: string): void { this.deleteCachedChunk(this.deltaOverlay.removeStructure(id)); }
  lightBrazier(brazierId: string, pos: { readonly x: number; readonly y: number }): void { this.deleteCachedChunk(this.deltaOverlay.lightBrazier(brazierId, pos)); }
  isBrazierLit(brazierId: string): boolean { return this.deltaOverlay.isBrazierLit(brazierId); }
  isStairwellUnlocked(): boolean { return this.deltaOverlay.isStairwellUnlocked(); }
  pedestalsLitCount(): number { return this.deltaOverlay.pedestalsLitCount(); }
  setStairwellUnlocked(unlocked: boolean, pos?: { readonly x: number; readonly y: number }): void {
    const prev = this.deltaOverlay.isStairwellUnlocked();
    const key = this.deltaOverlay.setStairwellUnlocked(unlocked, pos);
    if (key) { this.deleteCachedChunk(key); return; }
    if (prev !== unlocked) this.clearChunkCache();
  }
  setPedestalsLit(count: number): void { this.deltaOverlay.setPedestalsLit(count); }
  applyWorldDeltaSnapshot(snap: WorldDeltaSnapshot): void {
    const prevUnlocked = this.deltaOverlay.isStairwellUnlocked();
    for (const k of this.deltaOverlay.replaceFromSnapshot(snap)) this.deleteCachedChunk(k);
    if (prevUnlocked !== Boolean(snap.stairwellUnlocked)) this.clearChunkCache();
  }
}
