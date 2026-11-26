/** Continuous substepped sliding collision and obstacle pushout solver. */
import { forEachFootTile, resolveDestElevation } from "./jumpPhysics.js";
import { closestObstacleCorePoint, type BlockingObstacle } from "./propFootprints.js";
import { GroundKind } from "./types.js";
import type { WorldChunkCache } from "./collision.js";

export interface MovementQuery {
  readonly cache: WorldChunkCache; readonly x: number; readonly y: number; readonly dx: number; readonly dy: number; readonly radius: number;
  readonly footHalfX?: number | undefined; readonly footSegX?: number | undefined; readonly footSegY?: number | undefined;
  readonly elevation: number; readonly airborne?: boolean | undefined; readonly jumpZ?: number | undefined;
}

export interface MovementResult {
  readonly x: number; readonly y: number; readonly elevation: number; readonly elevationDrop: number;
  readonly speedMultiplier: number; readonly inWater: boolean; readonly inDeepWater: boolean;
}

interface StandCheck {
  readonly cache: WorldChunkCache; readonly x: number; readonly y: number; readonly radius: number;
  readonly footSegX?: number | undefined; readonly footSegY?: number | undefined;
  readonly fromElevation: number; readonly onStairs: boolean; readonly airborne: boolean; readonly canClimbUp: boolean;
}
interface Point2D { readonly x: number; readonly y: number; }
interface SubstepContext {
  readonly radius: number; readonly segX: number; readonly segY: number; readonly obstacles: readonly BlockingObstacle[];
  readonly checkBase: Omit<StandCheck, "x" | "y">; readonly prevOverlap: number;
}
const MAX_SUBSTEP_TILES = 0.08;
const PUSHOUT_ITERATIONS = 4;
const OVERLAP_EPS = 0.015;

function canStandAt(check: StandCheck): boolean {
  return forEachFootTile(check, (tx, ty) => {
    const tile = check.cache.tileAt(tx, ty);
    if (check.airborne) return tile.elevation <= check.fromElevation + (check.canClimbUp ? 1 : 0);
    const bridged = tile.stairs || check.onStairs;
    return bridged ? Math.abs(tile.elevation - check.fromElevation) <= 1 : tile.elevation === check.fromElevation;
  });
}

function fallbackNormal(ref: Point2D, obs: BlockingObstacle): Point2D {
  const rx = ref.x - obs.x; const ry = ref.y - obs.y;
  const mag = Math.hypot(rx, ry);
  return mag > 1e-4 ? { x: rx / mag, y: ry / mag } : { x: 0, y: 1 };
}

function pushOutOfInnerBox(pos: { x: number; y: number }, ref: Point2D, opts: { readonly obs: BlockingObstacle; readonly segX: number; readonly segY: number; readonly minDist: number }): void {
  const hx = (opts.obs.halfX ?? 0) + Math.abs(opts.segX); const hy = (opts.obs.halfY ?? 0) + Math.abs(opts.segY);
  if (hx <= 0 && hy <= 0) {
    const dir = fallbackNormal(ref, opts.obs);
    pos.x = opts.obs.x + dir.x * opts.minDist;
    pos.y = opts.obs.y + dir.y * opts.minDist;
    return;
  }
  const dx = pos.x - opts.obs.x; const dy = pos.y - opts.obs.y;
  const sx = dx < 0 ? -1 : 1; const sy = dy < 0 ? -1 : 1;
  if (hx - Math.abs(dx) < hy - Math.abs(dy)) pos.x = opts.obs.x + sx * (hx + opts.minDist);
  else pos.y = opts.obs.y + sy * (hy + opts.minDist);
}

function resolveSingleObstacle(pos: { x: number; y: number }, ref: Point2D, opts: { readonly radius: number; readonly segX: number; readonly segY: number; readonly obs: BlockingObstacle }): boolean {
  const core = closestObstacleCorePoint(opts.obs, { x: pos.x, y: pos.y, segX: opts.segX, segY: opts.segY });
  const vx = pos.x - core.x; const vy = pos.y - core.y;
  const minDist = opts.radius + opts.obs.radius;
  const distSq = vx * vx + vy * vy;
  if (distSq >= minDist * minDist) return false;
  if (distSq <= 1e-8) { pushOutOfInnerBox(pos, ref, { obs: opts.obs, segX: opts.segX, segY: opts.segY, minDist }); return true; }
  const dist = Math.sqrt(distSq);
  pos.x = core.x + (vx / dist) * minDist; pos.y = core.y + (vy / dist) * minDist;
  return true;
}

function pushOutOfObstacles(input: { readonly pos: Point2D; readonly ref: Point2D; readonly radius: number; readonly segX: number; readonly segY: number; readonly obstacles: readonly BlockingObstacle[] }): Point2D {
  const out = { x: input.pos.x, y: input.pos.y };
  for (let pass = 0; pass < PUSHOUT_ITERATIONS; pass++) {
    let moved = false;
    for (const obs of input.obstacles) moved = resolveSingleObstacle(out, input.ref, { radius: input.radius, segX: input.segX, segY: input.segY, obs }) || moved;
    if (!moved) break;
  }
  return out;
}

function maxObstacleOverlap(pos: Point2D, opts: { readonly radius: number; readonly segX: number; readonly segY: number; readonly obstacles: readonly BlockingObstacle[] }): number {
  let worst = 0;
  for (const obs of opts.obstacles) {
    const core = closestObstacleCorePoint(obs, { x: pos.x, y: pos.y, segX: opts.segX, segY: opts.segY });
    const overlap = opts.radius + obs.radius - Math.hypot(pos.x - core.x, pos.y - core.y);
    if (overlap > worst) worst = overlap;
  }
  return worst;
}

function acceptCandidate(cand: Point2D, cur: Point2D, ctx: SubstepContext): Point2D | null {
  const pushed = pushOutOfObstacles({ pos: cand, ref: cur, radius: ctx.radius, segX: ctx.segX, segY: ctx.segY, obstacles: ctx.obstacles });
  if (!canStandAt({ ...ctx.checkBase, x: pushed.x, y: pushed.y })) return null;
  const nextOverlap = maxObstacleOverlap(pushed, ctx);
  return nextOverlap <= OVERLAP_EPS || nextOverlap < ctx.prevOverlap - 1e-4 ? pushed : null;
}

function advanceSubstep(cur: Point2D, delta: Point2D, ctx: Omit<SubstepContext, "prevOverlap">): Point2D {
  const sctx: SubstepContext = { ...ctx, prevOverlap: maxObstacleOverlap(cur, ctx) };
  const nx = canStandAt({ ...ctx.checkBase, x: cur.x + delta.x, y: cur.y }) ? cur.x + delta.x : cur.x;
  const ny = canStandAt({ ...ctx.checkBase, x: nx, y: cur.y + delta.y }) ? cur.y + delta.y : cur.y;
  for (const cand of [{ x: nx, y: ny }, { x: cur.x + delta.x, y: cur.y }, { x: cur.x, y: cur.y + delta.y }]) {
    if (!canStandAt({ ...ctx.checkBase, ...cand })) continue;
    const ok = acceptCandidate(cand, cur, sctx);
    if (ok) return ok;
  }
  return cur;
}

function filterNearObstacles(opts: { readonly cache: WorldChunkCache; readonly x: number; readonly y: number; readonly range: number; readonly elevation: number; readonly onStairs: boolean }): readonly BlockingObstacle[] {
  return opts.cache.blockingObstaclesNear(opts.x, opts.y).filter(
    (obs) => (opts.onStairs || obs.elevation === opts.elevation) && Math.abs(obs.x - opts.x) <= opts.range && Math.abs(obs.y - opts.y) <= opts.range,
  );
}

function computeDestWaterState(tile: { readonly ground: GroundKind }) {
  const inDeepWater = tile.ground === GroundKind.DeepWater;
  const inWater = inDeepWater || tile.ground === GroundKind.ShallowWater;
  return { inWater, inDeepWater, speedMultiplier: inDeepWater ? 0.56 : (inWater ? 0.78 : 1) };
}

export function resolveMovement(query: MovementQuery): MovementResult {
  const { cache, dx, dy, radius, elevation } = query;
  const segX = query.footSegX ?? query.footHalfX ?? 0;
  const segY = query.footSegY ?? 0;
  const airborne = Boolean(query.airborne);
  const onStairs = cache.tileAt(Math.floor(query.x), Math.floor(query.y)).stairs;
  const checkBase = { cache, radius, footSegX: segX, footSegY: segY, fromElevation: elevation, onStairs, airborne, canClimbUp: (query.jumpZ ?? 0) >= 0.42 };
  const range = Math.hypot(dx, dy) + radius + Math.max(Math.abs(segX), Math.abs(segY)) + 3.5;
  const obstacles = filterNearObstacles({ cache, x: query.x, y: query.y, range, elevation, onStairs });
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / MAX_SUBSTEP_TILES));
  const delta = { x: dx / steps, y: dy / steps };
  let cur: Point2D = { x: query.x, y: query.y };
  for (let i = 0; i < steps; i++) cur = advanceSubstep(cur, delta, { radius, segX, segY, obstacles, checkBase });
  const destTile = cache.tileAt(Math.floor(cur.x), Math.floor(cur.y));
  const { nextElevation, elevationDrop } = resolveDestElevation((tx, ty) => cache.tileAt(tx, ty).elevation, { x: cur.x, y: cur.y, radius, footSegX: segX, footSegY: segY, elevation, airborne, stairs: destTile.stairs });
  return { x: cur.x, y: cur.y, elevation: nextElevation, elevationDrop, ...computeDestWaterState(destTile) };
}
