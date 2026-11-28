/** Tile-level walkability, elevation stepping, and BFS reachability over the Havenhold raster. */
import { TOWN_SURFACES, WILDERNESS_SURFACE, rasterIndexOf, type TownLayoutSource, type TownRaster } from "@dc2d/content";

const BLOCKING_SURFACES = new Set(["river-water", "canal-water", "building", "town-wall"]);

export function isWalkableIdx(r: TownRaster, idx: number): boolean {
  const s = r.surface[idx] ?? WILDERNESS_SURFACE;
  if (s === WILDERNESS_SURFACE || r.inside[idx] !== 1) return false;
  return !BLOCKING_SURFACES.has(TOWN_SURFACES[s] ?? "");
}

/** Mirrors movementSolver: equal elevation, or a 1-level step when either tile is a stairs tile. */
export function canStepBetween(r: TownRaster, a: number, b: number): boolean {
  const ea = r.elevation[a] ?? 0;
  const eb = r.elevation[b] ?? 0;
  if (ea === eb) return true;
  const bridged = (r.stairs[a] ?? 0) === 1 || (r.stairs[b] ?? 0) === 1;
  return bridged && Math.abs(ea - eb) <= 1;
}

function neighborsOf(r: TownRaster, idx: number): number[] {
  const x = idx % r.width;
  const out = [idx - r.width, idx + r.width];
  if (x > 0) out.push(idx - 1);
  if (x < r.width - 1) out.push(idx + 1);
  return out.filter((n) => n >= 0 && n < r.surface.length);
}

/** Flood fill from a world point; returns a per-tile visited mask (empty when the start is blocked). */
function floodReachable(r: TownRaster, start: readonly [number, number]): Uint8Array {
  const seen = new Uint8Array(r.surface.length);
  const origin = rasterIndexOf(r, start[0], start[1]);
  if (origin < 0 || !isWalkableIdx(r, origin)) return seen;
  const queue = [origin];
  seen[origin] = 1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head] as number;
    for (const n of neighborsOf(r, cur)) {
      if (seen[n] === 1 || !isWalkableIdx(r, n) || !canStepBetween(r, cur, n)) continue;
      seen[n] = 1;
      queue.push(n);
    }
  }
  return seen;
}

/** Names of door stoops and anchors not reachable from the given start point. */
export function unreachableTargets(src: TownLayoutSource, r: TownRaster, start: readonly [number, number]): string[] {
  const seen = floodReachable(r, start);
  const missing: string[] = [];
  for (const b of src.buildings) {
    for (const d of b.doors) if (seen[rasterIndexOf(r, d.x, d.y)] !== 1) missing.push(`door:${b.id}@${d.x},${d.y}`);
  }
  for (const [name, [x, y]] of Object.entries(src.anchors)) {
    const idx = rasterIndexOf(r, x, y);
    if (isWalkableIdx(r, idx) && seen[idx] !== 1) missing.push(`anchor:${name}`);
  }
  return missing;
}
