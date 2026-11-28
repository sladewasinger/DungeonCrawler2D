/** Pure chunk-scoped delta keys, extraction, and incremental patch helpers for WorldDeltaOverlay. */
import { chunkKey, worldToChunkCoord } from "../world/types.js";
import type { PlacedStructureRecord } from "./campBuilding.js";
import type { DepletedPropDelta } from "./worldDeltas.js";

export interface ChunkWorldDelta {
  readonly cx: number; readonly cy: number;
  readonly depleted: readonly DepletedPropDelta[];
  readonly structures: readonly PlacedStructureRecord[];
  readonly litBraziers?: readonly string[] | undefined;
}

export interface WorldDeltaPatch {
  readonly reset?: boolean | undefined;
  readonly chunks: readonly ChunkWorldDelta[];
  readonly stairwellUnlocked?: boolean | undefined;
  readonly pedestalsLit?: number | undefined;
}

function parseChunkCoordToken(part: string): string | null {
  if (!part.includes(",")) return null;
  const [cxStr, cyStr] = part.split(",");
  const cx = Number(cxStr); const cy = Number(cyStr);
  return Number.isFinite(cx) && Number.isFinite(cy) ? chunkKey(cx, cy) : null;
}

export function keyFromBrazierId(brazierId: string, x?: number, y?: number): string | null {
  if (x !== undefined && y !== undefined) return chunkKey(worldToChunkCoord(Math.floor(x)), worldToChunkCoord(Math.floor(y)));
  for (const part of brazierId.split(":").slice(1)) {
    const parsed = parseChunkCoordToken(part);
    if (parsed) return parsed;
  }
  return null;
}

export function keyFromPropIdOrPos(propId: string, delta?: { readonly cx?: number | undefined; readonly cy?: number | undefined }): string | null {
  if (delta?.cx !== undefined && delta?.cy !== undefined) return chunkKey(delta.cx, delta.cy);
  const colon = propId.indexOf(":");
  if (colon < 0) return null;
  const [pxStr, pyStr] = propId.slice(colon + 1).split(",");
  const px = Number(pxStr); const py = Number(pyStr);
  if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
  return chunkKey(worldToChunkCoord(Math.floor(px / 10)), worldToChunkCoord(Math.floor(py / 10)));
}

export function extractChunkDelta(opts: {
  readonly key: string; readonly cx: number; readonly cy: number;
  readonly depleted: ReadonlyMap<string, DepletedPropDelta>; readonly propKeys: ReadonlyMap<string, string>;
  readonly structures: readonly PlacedStructureRecord[]; readonly litBraziers: ReadonlySet<string>;
}): ChunkWorldDelta {
  const depleted: DepletedPropDelta[] = [];
  for (const d of opts.depleted.values()) {
    if ((opts.propKeys.get(d.propId) ?? keyFromPropIdOrPos(d.propId, d)) === opts.key) depleted.push(d);
  }
  const lit: string[] = [];
  for (const id of opts.litBraziers) if (keyFromBrazierId(id) === opts.key) lit.push(id);
  return { cx: opts.cx, cy: opts.cy, depleted, structures: [...opts.structures], ...(lit.length > 0 ? { litBraziers: lit } : {}) };
}

function clearChunkEntries(opts: {
  readonly key: string; readonly depleted: Map<string, DepletedPropDelta>; readonly propKeys: Map<string, string>;
  readonly structures: Map<string, PlacedStructureRecord>; readonly structureChunks: Map<string, PlacedStructureRecord[]>;
  readonly litBraziers: Set<string>;
}): void {
  for (const [id, d] of [...opts.depleted]) {
    if ((opts.propKeys.get(id) ?? keyFromPropIdOrPos(d.propId, d)) === opts.key) { opts.depleted.delete(id); opts.propKeys.delete(id); }
  }
  for (const s of opts.structureChunks.get(opts.key) ?? []) opts.structures.delete(s.id);
  opts.structureChunks.delete(opts.key);
  for (const id of [...opts.litBraziers]) if (keyFromBrazierId(id) === opts.key) opts.litBraziers.delete(id);
}

export function applyChunkPatchToState(opts: {
  readonly patch: WorldDeltaPatch;
  readonly depleted: Map<string, DepletedPropDelta>; readonly propKeys: Map<string, string>;
  readonly structures: Map<string, PlacedStructureRecord>; readonly structureChunks: Map<string, PlacedStructureRecord[]>;
  readonly litBraziers: Set<string>; readonly chunkRevs: Map<string, number>;
  readonly onAddStructure: (rec: PlacedStructureRecord) => string;
}): readonly string[] {
  if (opts.patch.reset) {
    opts.depleted.clear(); opts.propKeys.clear(); opts.structures.clear();
    opts.structureChunks.clear(); opts.litBraziers.clear();
  }
  const dirty: string[] = [];
  for (const chunk of opts.patch.chunks) {
    const key = chunkKey(chunk.cx, chunk.cy);
    clearChunkEntries({
      key, depleted: opts.depleted, propKeys: opts.propKeys, structures: opts.structures,
      structureChunks: opts.structureChunks, litBraziers: opts.litBraziers,
    });
    for (const d of chunk.depleted) { opts.depleted.set(d.propId, d); opts.propKeys.set(d.propId, key); }
    for (const b of chunk.litBraziers ?? []) opts.litBraziers.add(b);
    for (const s of chunk.structures) opts.onAddStructure(s);
    opts.chunkRevs.set(key, (opts.chunkRevs.get(key) ?? 0) + 1);
    dirty.push(key);
  }
  return dirty;
}
