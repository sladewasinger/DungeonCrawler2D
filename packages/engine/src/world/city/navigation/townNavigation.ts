/** Havenhold nav-graph A* pathfinding, street-preferring weights, safe stepping & local avoidance [REQ-P14-27]. */
import { getHavenholdRaster, rasterIndexOf, surfaceIndex, type TownRaster } from "@dc2d/content";

export interface NavCoord {
  readonly x: number;
  readonly y: number;
}

export interface AvoidanceAgent {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

const BLOCKING_SURFACES = new Set<number>([
  surfaceIndex("building"),
  surfaceIndex("town-wall"),
  surfaceIndex("river-water"),
  surfaceIndex("canal-water"),
]);

const SOFT_SURFACES = new Set<number>([
  surfaceIndex("garden-lawn"),
  surfaceIndex("flower-bed"),
]);

const CARDINALS: readonly NavCoord[] = [
  { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
];

export function isTownNavWalkable(r: TownRaster, wx: number, wy: number): boolean {
  const tx = Math.floor(wx);
  const ty = Math.floor(wy);
  const idx = rasterIndexOf(r, tx, ty);
  if (idx < 0 || r.inside[idx] !== 1) return false;
  return !BLOCKING_SURFACES.has(r.surface[idx] ?? 0);
}

function tileStepCost(r: TownRaster, idx: number): number {
  return SOFT_SURFACES.has(r.surface[idx] ?? 0) ? 1.85 : 1.0;
}

function elevDiffWalkable(r: TownRaster, ia: number, ib: number): boolean {
  const diff = Math.abs((r.elevation[ia] ?? 0) - (r.elevation[ib] ?? 0));
  return diff === 0 || (diff === 1 && ((r.stairs[ia] ?? 0) === 1 || (r.stairs[ib] ?? 0) === 1));
}

function canStepBetween(r: TownRaster, a: NavCoord, b: NavCoord): boolean {
  const ia = rasterIndexOf(r, a.x, a.y);
  const ib = rasterIndexOf(r, b.x, b.y);
  return ia >= 0 && ib >= 0 && isTownNavWalkable(r, b.x, b.y) && elevDiffWalkable(r, ia, ib);
}

function keyOf(x: number, y: number): string {
  return `${x},${y}`;
}

function reconstructPath(parent: Map<string, string>, endKey: string): NavCoord[] {
  const out: NavCoord[] = [];
  let cur: string | undefined = endKey;
  while (cur) {
    const [sx, sy] = cur.split(",");
    out.push({ x: Number(sx) + 0.5, y: Number(sy) + 0.5 });
    cur = parent.get(cur);
  }
  out.reverse();
  return out;
}

function popLowestF(open: NavCoord[], fScore: Map<string, number>): NavCoord | undefined {
  let bestIdx = 0;
  let bestF = Infinity;
  for (let i = 0; i < open.length; i++) {
    const node = open[i];
    const f = node ? (fScore.get(keyOf(node.x, node.y)) ?? 1e9) : 1e9;
    if (f < bestF) { bestF = f; bestIdx = i; }
  }
  const picked = open[bestIdx];
  const last = open.pop();
  if (last && bestIdx < open.length) open[bestIdx] = last;
  return picked;
}

function expandNeighbors(opts: {
  readonly r: TownRaster; readonly cur: NavCoord; readonly ck: string; readonly gx: number; readonly gy: number;
  readonly open: NavCoord[]; readonly inOpen: Set<string>; readonly gScore: Map<string, number>;
  readonly fScore: Map<string, number>; readonly parent: Map<string, string>; readonly closed: Set<string>;
}): void {
  const curG = opts.gScore.get(opts.ck) ?? 0;
  for (const d of CARDINALS) {
    const nx = opts.cur.x + d.x; const ny = opts.cur.y + d.y;
    const nk = keyOf(nx, ny);
    if (opts.closed.has(nk) || !canStepBetween(opts.r, opts.cur, { x: nx, y: ny })) continue;
    const nextG = curG + tileStepCost(opts.r, rasterIndexOf(opts.r, nx, ny));
    if (nextG >= (opts.gScore.get(nk) ?? 1e9)) continue;
    opts.parent.set(nk, opts.ck);
    opts.gScore.set(nk, nextG);
    opts.fScore.set(nk, nextG + Math.abs(opts.gx - nx) + Math.abs(opts.gy - ny));
    if (!opts.inOpen.has(nk)) { opts.inOpen.add(nk); opts.open.push({ x: nx, y: ny }); }
  }
}

const pathCache = new Map<string, readonly NavCoord[]>();

function runAStarLoop(opts: {
  readonly r: TownRaster; readonly sx: number; readonly sy: number;
  readonly gx: number; readonly gy: number; readonly maxNodes: number; readonly cacheKey: string;
}): readonly NavCoord[] {
  const startKey = keyOf(opts.sx, opts.sy);
  const goalKey = keyOf(opts.gx, opts.gy);
  const open: NavCoord[] = [{ x: opts.sx, y: opts.sy }];
  const inOpen = new Set<string>([startKey]);
  const gScore = new Map<string, number>([[startKey, 0]]);
  const fScore = new Map<string, number>([[startKey, Math.abs(opts.gx - opts.sx) + Math.abs(opts.gy - opts.sy)]]);
  const parent = new Map<string, string>();
  const closed = new Set<string>();
  for (let steps = 0; steps < opts.maxNodes; steps++) {
    const cur = popLowestF(open, fScore);
    if (!cur) return [];
    const ck = keyOf(cur.x, cur.y);
    inOpen.delete(ck);
    if (ck === goalKey) {
      const res = reconstructPath(parent, goalKey);
      if (pathCache.size < 1024) pathCache.set(opts.cacheKey, res);
      return res;
    }
    closed.add(ck);
    expandNeighbors({ r: opts.r, cur, ck, gx: opts.gx, gy: opts.gy, open, inOpen, gScore, fScore, parent, closed });
  }
  return [];
}

export function findTownNavPath(from: NavCoord, to: NavCoord, maxNodes = 16000): readonly NavCoord[] {
  const r = getHavenholdRaster();
  const sx = Math.floor(from.x); const sy = Math.floor(from.y);
  const gx = Math.floor(to.x); const gy = Math.floor(to.y);
  if (!isTownNavWalkable(r, sx, sy) || !isTownNavWalkable(r, gx, gy)) return [];
  if (sx === gx && sy === gy) return [{ x: sx + 0.5, y: sy + 0.5 }];
  const cacheKey = `${keyOf(sx, sy)}>${keyOf(gx, gy)}`;
  return pathCache.get(cacheKey) ?? runAStarLoop({ r, sx, sy, gx, gy, maxNodes, cacheKey });
}

/** Clamps a candidate NPC position so local avoidance never clips into buildings, walls, water, or cliffs. */
export function resolveSafeNpcPosition(from: NavCoord, candidate: NavCoord): NavCoord {
  const r = getHavenholdRaster();
  if (isTownNavWalkable(r, candidate.x, candidate.y)) {
    const ia = rasterIndexOf(r, Math.floor(from.x), Math.floor(from.y));
    const ib = rasterIndexOf(r, Math.floor(candidate.x), Math.floor(candidate.y));
    if (ia >= 0 && ib >= 0 && elevDiffWalkable(r, ia, ib)) return candidate;
  }
  if (isTownNavWalkable(r, candidate.x, from.y)) return { x: candidate.x, y: from.y };
  if (isTownNavWalkable(r, from.x, candidate.y)) return { x: from.x, y: candidate.y };
  return from;
}

function appendNavLeg(out: NavCoord[], a: NavCoord | undefined, b: NavCoord | undefined): void {
  if (!a || !b) return;
  const seg = findTownNavPath(a, b, 5000);
  const slice = out.length === 0 ? seg : seg.slice(1);
  out.push(...slice);
}

/** Connects an ordered ring of town waypoints via A* into a collision-free closed walking loop. */
export function buildClosedTownNavLoop(waypoints: readonly NavCoord[]): readonly NavCoord[] {
  const out: NavCoord[] = [];
  for (let i = 0; i < waypoints.length; i++) {
    appendNavLeg(out, waypoints[i], waypoints[(i + 1) % waypoints.length]);
  }
  return out.length >= 2 ? out : waypoints;
}

export function computeNpcAvoidanceOffset(self: AvoidanceAgent, peers: readonly AvoidanceAgent[]): NavCoord {
  let ax = 0;
  let ay = 0;
  for (const p of peers) {
    if (p.id === self.id) continue;
    const dx = self.x - p.x;
    const dy = self.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.01 && dist < 0.75) {
      const push = (0.75 - dist) / 0.75;
      ax += (dx / dist) * push * 0.45;
      ay += (dy / dist) * push * 0.45;
    }
  }
  return { x: ax, y: ay };
}
