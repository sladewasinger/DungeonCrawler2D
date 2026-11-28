/** Continuous substepped sliding collision and obstacle pushout solver. */
import { resolveDestElevation } from "./jumpPhysics.js";
import { closestObstacleCorePoint, type BlockingObstacle } from "./propFootprints.js";
import { maxBuildingPolygonOverlap, pushOutOfBuildingPolygons } from "./city/buildingPolygonCollision.js";
import { clampInteriorPosition } from "./city/interiorLayouts.js";
import {
  canStandAt, computeCornerSlideCandidate, pushOutOfBlockingTiles, slideAxis,
  type Point2D, type StandCheckBase,
} from "./tileWallSlide.js";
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

interface SubstepContext {
  readonly radius: number; readonly segX: number; readonly segY: number; readonly obstacles: readonly BlockingObstacle[];
  readonly checkBase: StandCheckBase; readonly prevOverlap: number;
}
const MAX_SUBSTEP_TILES = 0.08;
const PUSHOUT_ITERATIONS = 4;
const OVERLAP_EPS = 0.015;

const movedBetween = (a: Point2D, b: Point2D): boolean => Math.abs(a.x - b.x) > 1e-6 || Math.abs(a.y - b.y) > 1e-6;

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

function pushOutOfObstacles(input: { readonly zoneId: string; readonly enabled: boolean; readonly pos: Point2D; readonly ref: Point2D; readonly radius: number; readonly segX: number; readonly segY: number; readonly obstacles: readonly BlockingObstacle[] }): Point2D {
  let out = { x: input.pos.x, y: input.pos.y };
  for (let pass = 0; pass < PUSHOUT_ITERATIONS; pass++) {
    let moved = false;
    for (const obs of input.obstacles) moved = resolveSingleObstacle(out, input.ref, { radius: input.radius, segX: input.segX, segY: input.segY, obs }) || moved;
    if (!moved) break;
  }
  out = pushOutOfBuildingPolygons(out, { zoneId: input.zoneId, enabled: input.enabled, radius: input.radius, segX: input.segX, segY: input.segY });
  return out;
}

function maxObstacleOverlap(pos: Point2D, opts: { readonly zoneId: string; readonly enabled: boolean; readonly radius: number; readonly segX: number; readonly segY: number; readonly obstacles: readonly BlockingObstacle[] }): number {
  let worst = maxBuildingPolygonOverlap(pos, opts);
  for (const obs of opts.obstacles) {
    const core = closestObstacleCorePoint(obs, { x: pos.x, y: pos.y, segX: opts.segX, segY: opts.segY });
    const overlap = opts.radius + obs.radius - Math.hypot(pos.x - core.x, pos.y - core.y);
    if (overlap > worst) worst = overlap;
  }
  return worst;
}

function acceptCandidate(cand: Point2D, cur: Point2D, ctx: SubstepContext): Point2D | null {
  const polyOn = ctx.checkBase.cache.hasHavenholdPolygons?.() ?? false;
  const pushed = pushOutOfObstacles({ zoneId: ctx.checkBase.cache.zoneId, enabled: polyOn, pos: cand, ref: cur, radius: ctx.radius, segX: ctx.segX, segY: ctx.segY, obstacles: ctx.obstacles });
  if (!canStandAt(ctx.checkBase, pushed)) return null;
  const nextOverlap = maxObstacleOverlap(pushed, { ...ctx, zoneId: ctx.checkBase.cache.zoneId, enabled: polyOn });
  return nextOverlap <= OVERLAP_EPS || nextOverlap < ctx.prevOverlap - 1e-4 ? pushed : null;
}

function pickLinearCandidate(cur: Point2D, delta: Point2D, sctx: SubstepContext): Point2D | null {
  const isStatic = !movedBetween(delta, { x: 0, y: 0 });
  const cands = [
    { x: cur.x + delta.x, y: cur.y + delta.y },
    slideAxis(cur, delta, sctx.checkBase),
    { x: cur.x + delta.x, y: cur.y },
    { x: cur.x, y: cur.y + delta.y },
  ];
  for (const cand of cands) {
    const ok = (isStatic || movedBetween(cand, cur)) && canStandAt(sctx.checkBase, cand) ? acceptCandidate(cand, cur, sctx) : null;
    if (ok && (isStatic || movedBetween(ok, cur))) return ok;
  }
  return null;
}

function tryCornerCandidate(cur: Point2D, delta: Point2D, sctx: SubstepContext): Point2D | null {
  const corner = computeCornerSlideCandidate(cur, delta, sctx.checkBase);
  if (!corner || !canStandAt(sctx.checkBase, corner)) return null;
  const ok = acceptCandidate(corner, cur, sctx);
  return ok && movedBetween(ok, cur) ? ok : null;
}

function advanceSubstep(cur: Point2D, delta: Point2D, ctx: Omit<SubstepContext, "prevOverlap">): Point2D {
  const polyOn = ctx.checkBase.cache.hasHavenholdPolygons?.() ?? false;
  const sctx: SubstepContext = { ...ctx, prevOverlap: maxObstacleOverlap(cur, { ...ctx, zoneId: ctx.checkBase.cache.zoneId, enabled: polyOn }) };
  return pickLinearCandidate(cur, delta, sctx) ?? tryCornerCandidate(cur, delta, sctx) ?? cur;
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

function tryInitialDepen(cur: Point2D, checkBase: StandCheckBase, obsOpts: { readonly zoneId: string; readonly enabled: boolean; readonly radius: number; readonly segX: number; readonly segY: number; readonly obstacles: readonly BlockingObstacle[] }): Point2D {
  const depen = pushOutOfBlockingTiles(cur, checkBase);
  if (!movedBetween(depen, cur)) return cur;
  return maxObstacleOverlap(depen, obsOpts) <= maxObstacleOverlap(cur, obsOpts) + OVERLAP_EPS ? depen : cur;
}

export function resolveMovement(query: MovementQuery): MovementResult {
  const { cache, dx, dy, radius, elevation } = query;
  const segX = query.footSegX ?? query.footHalfX ?? 0;
  const segY = query.footSegY ?? 0;
  const airborne = Boolean(query.airborne);
  const onStairs = cache.tileAt(Math.floor(query.x), Math.floor(query.y)).stairs;
  const checkBase: StandCheckBase = { cache, radius, footSegX: segX, footSegY: segY, fromElevation: elevation, onStairs, airborne, canClimbUp: (query.jumpZ ?? 0) >= 0.42 };
  const range = Math.hypot(dx, dy) + radius + Math.max(Math.abs(segX), Math.abs(segY)) + 3.5;
  const obstacles = filterNearObstacles({ cache, x: query.x, y: query.y, range, elevation, onStairs });
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / MAX_SUBSTEP_TILES));
  const delta = { x: dx / steps, y: dy / steps };
  const obsOpts = { zoneId: cache.zoneId, enabled: Boolean(cache.hasHavenholdPolygons?.()), radius, segX, segY, obstacles };
  let cur = tryInitialDepen({ x: query.x, y: query.y }, checkBase, obsOpts);
  for (let i = 0; i < steps; i++) cur = advanceSubstep(cur, delta, { radius, segX, segY, obstacles, checkBase });
  cur = clampInteriorPosition(cache.zoneId, cur, radius);
  const destTile = cache.tileAt(Math.floor(cur.x), Math.floor(cur.y));
  const { nextElevation, elevationDrop } = resolveDestElevation((tx, ty) => cache.tileAt(tx, ty).elevation, { x: cur.x, y: cur.y, radius, footSegX: segX, footSegY: segY, elevation, airborne, stairs: destTile.stairs });
  return { x: cur.x, y: cur.y, elevation: nextElevation, elevationDrop, ...computeDestWaterState(destTile) };
}
