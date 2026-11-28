/** Pure tile-boundary wall sliding, corner nudging, and turn depenetration helpers. */
import { clamp } from "../math/noise.js";
import { GroundKind } from "./types.js";
import type { WorldChunkCache } from "./collision.js";
import { footHalfExtents, forEachFootTile } from "./jumpPhysics.js";

export interface StandCheckBase {
  readonly cache: WorldChunkCache;
  readonly radius: number;
  readonly footSegX?: number | undefined;
  readonly footSegY?: number | undefined;
  readonly fromElevation: number;
  readonly onStairs: boolean;
  readonly airborne: boolean;
  readonly canClimbUp: boolean;
}

export interface Point2D { readonly x: number; readonly y: number }

const TILE_EPS = 1e-4;
const CORNER_OFFSETS = [0.08, 0.16, 0.24, 0.32, 0.42] as const;

function isTileStandable(check: StandCheckBase, tx: number, ty: number): boolean {
  const tile = check.cache.tileAt(tx, ty);
  if (tile.ground === GroundKind.InteriorVoid) return false;
  if (check.airborne) return tile.elevation <= check.fromElevation + (check.canClimbUp ? 1 : 0);
  const bridged = tile.stairs || check.onStairs;
  return bridged ? Math.abs(tile.elevation - check.fromElevation) <= 1 : tile.elevation === check.fromElevation;
}

export function canStandAt(check: StandCheckBase, pos: Point2D): boolean {
  return forEachFootTile({ ...check, x: pos.x, y: pos.y }, (tx, ty) => isTileStandable(check, tx, ty));
}

function tileAxisPenetration(opts: {
  readonly center: number; readonly half: number; readonly tileStart: number;
}): number {
  if (opts.center < opts.tileStart + 0.5) return -((opts.center + opts.half - opts.tileStart) + TILE_EPS);
  return ((opts.tileStart + 1) - (opts.center - opts.half)) + TILE_EPS;
}

function tilePushCandidate(opts: {
  readonly pos: Point2D; readonly check: StandCheckBase; readonly ext: { readonly rx: number; readonly ry: number }; readonly tx: number; readonly ty: number;
}): { readonly dist: number; readonly delta: Point2D } | null {
  if (isTileStandable(opts.check, opts.tx, opts.ty)) return null;
  const dx = tileAxisPenetration({ center: opts.pos.x, half: opts.ext.rx, tileStart: opts.tx });
  const dy = tileAxisPenetration({ center: opts.pos.y, half: opts.ext.ry, tileStart: opts.ty });
  const pickX = Math.abs(dx) <= Math.abs(dy);
  return { dist: pickX ? Math.abs(dx) : Math.abs(dy), delta: pickX ? { x: dx, y: 0 } : { x: 0, y: dy } };
}

function bestBlockingTileNudge(pos: Point2D, check: StandCheckBase, ext: { readonly rx: number; readonly ry: number }): Point2D | null {
  let bestDelta: Point2D | null = null;
  let bestDist = Math.max(ext.rx, ext.ry) + 0.05;
  for (let ty = Math.floor(pos.y - ext.ry); ty <= Math.floor(pos.y + ext.ry); ty++) {
    for (let tx = Math.floor(pos.x - ext.rx); tx <= Math.floor(pos.x + ext.rx); tx++) {
      const hit = tilePushCandidate({ pos, check, ext, tx, ty });
      if (hit && hit.dist < bestDist) { bestDist = hit.dist; bestDelta = hit.delta; }
    }
  }
  return bestDelta;
}

/** Gently pushes foot collider out of adjacent blocking tiles (e.g. after 90-degree stance widens). */
export function pushOutOfBlockingTiles(pos: Point2D, check: StandCheckBase): Point2D {
  if (!isTileStandable(check, Math.floor(pos.x), Math.floor(pos.y)) || canStandAt(check, pos)) return pos;
  const ext = footHalfExtents(check);
  let cur: Point2D = { x: pos.x, y: pos.y };
  for (let pass = 0; pass < 2; pass++) {
    if (canStandAt(check, cur)) return cur;
    const delta = bestBlockingTileNudge(cur, check, ext);
    if (!delta) break;
    cur = { x: cur.x + delta.x, y: cur.y + delta.y };
  }
  return canStandAt(check, cur) ? cur : pos;
}

function clampSingleAxis(opts: {
  readonly val: number; readonly d: number; readonly half: number; readonly check: (next: number) => boolean;
}): number {
  if (Math.abs(opts.d) <= 1e-8) return opts.val;
  if (opts.check(opts.val + opts.d)) return opts.val + opts.d;
  if (!opts.check(opts.val)) return opts.val;
  const bound = opts.d > 0
    ? Math.floor(opts.val + opts.d + opts.half) - opts.half - TILE_EPS
    : Math.floor(opts.val + opts.d - opts.half) + 1 + opts.half + TILE_EPS;
  const clamped = clamp(bound, Math.min(opts.val, opts.val + opts.d), Math.max(opts.val, opts.val + opts.d));
  return opts.check(clamped) ? clamped : opts.val;
}

/** Moves along X and Y independently, clamping flush against tile walls rather than stopping short. */
export function slideAxis(pos: Point2D, delta: Point2D, check: StandCheckBase): Point2D {
  const ext = footHalfExtents(check);
  const nx = clampSingleAxis({ val: pos.x, d: delta.x, half: ext.rx, check: (x) => canStandAt(check, { x, y: pos.y }) });
  const ny = clampSingleAxis({ val: pos.y, d: delta.y, half: ext.ry, check: (y) => canStandAt(check, { x: nx, y }) });
  return { x: nx, y: ny };
}

function offsetPos(opts: { readonly cur: Point2D; readonly perp: number; readonly fwd: number; readonly horizontal: boolean }): Point2D {
  return opts.horizontal ? { x: opts.cur.x + opts.fwd, y: opts.cur.y + opts.perp } : { x: opts.cur.x + opts.perp, y: opts.cur.y + opts.fwd };
}

function findCornerOffset(opts: {
  readonly cur: Point2D; readonly sign: -1 | 1; readonly horizontal: boolean; readonly primary: number; readonly check: StandCheckBase;
}): number | null {
  for (const off of CORNER_OFFSETS) {
    const shifted = offsetPos({ cur: opts.cur, perp: opts.sign * off, fwd: 0, horizontal: opts.horizontal });
    const advanced = offsetPos({ cur: opts.cur, perp: opts.sign * off, fwd: opts.primary, horizontal: opts.horizontal });
    if (canStandAt(opts.check, shifted) && canStandAt(opts.check, advanced)) return off;
  }
  return null;
}

function pickCornerAxis(delta: Point2D): { readonly horizontal: boolean; readonly primary: number } | null {
  const ax = Math.abs(delta.x); const ay = Math.abs(delta.y);
  if (ax <= 1e-5 && ay <= 1e-5) return null;
  if (ax > ay && ay <= ax * 0.5) return { horizontal: true, primary: delta.x };
  if (ay >= ax && ax <= ay * 0.5) return { horizontal: false, primary: delta.y };
  return null;
}

/** Nudges perpendicular around convex corners (e.g. alley mouths) when only one side opens cleanly. */
export function computeCornerSlideCandidate(cur: Point2D, delta: Point2D, check: StandCheckBase): Point2D | null {
  const axis = pickCornerAxis(delta);
  if (!axis || canStandAt(check, offsetPos({ cur, perp: 0, fwd: axis.primary, horizontal: axis.horizontal }))) return null;
  const neg = findCornerOffset({ cur, sign: -1, ...axis, check });
  const pos = findCornerOffset({ cur, sign: 1, ...axis, check });
  if ((neg === null) === (pos === null)) return null;
  const sign = neg !== null ? -1 : 1;
  const dist = Math.min(neg ?? pos ?? 0, Math.abs(axis.primary) * 0.85);
  return offsetPos({ cur, perp: sign * dist, fwd: 0, horizontal: axis.horizontal });
}
