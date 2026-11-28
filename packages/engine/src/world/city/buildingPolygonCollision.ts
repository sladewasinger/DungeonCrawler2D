/** Exact circle/capsule-vs-polygon collision & sliding for diagonal/chamfered Havenhold buildings. */
import { getActiveTownLayout, type LayoutBuilding, type TownLayoutSource } from "@dc2d/content";

export interface Point2D { readonly x: number; readonly y: number }

interface SolidBuildingPoly {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly polygon: readonly (readonly [number, number])[];
  readonly hasDiagonalEdge: boolean;
}

function hasDiagonalSegment(poly: readonly (readonly [number, number])[]): boolean {
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (a && b && Math.abs(a[0] - b[0]) > 1e-4 && Math.abs(a[1] - b[1]) > 1e-4) return true;
  }
  return false;
}

function indexBuildingPoly(b: LayoutBuilding): SolidBuildingPoly {
  const xs = b.polygon.map((p) => p[0]);
  const ys = b.polygon.map((p) => p[1]);
  return {
    id: b.id,
    minX: Math.min(...xs), maxX: Math.max(...xs),
    minY: Math.min(...ys), maxY: Math.max(...ys),
    polygon: b.polygon,
    hasDiagonalEdge: hasDiagonalSegment(b.polygon),
  };
}

let polyCache: {
  readonly layout: TownLayoutSource;
  readonly solid: readonly SolidBuildingPoly[];
  readonly diagMap: ReadonlyMap<string, SolidBuildingPoly>;
} | null = null;

function getSolidBuildingIndex() {
  const layout = getActiveTownLayout();
  if (polyCache && polyCache.layout === layout) return polyCache;
  const solid = layout.buildings.map(indexBuildingPoly);
  polyCache = { layout, solid, diagMap: new Map(solid.map((s) => [s.id, s])) };
  return polyCache;
}

export function buildingHasDiagonalEdge(id: string): boolean {
  return getSolidBuildingIndex().diagMap.get(id)?.hasDiagonalEdge ?? false;
}

function pointInOrOnPoly(px: number, py: number, poly: readonly (readonly [number, number])[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const pi = poly[i];
    const pj = poly[j];
    if (!pi || !pj) continue;
    const hit = ((pi[1] > py) !== (pj[1] > py)) && (px < ((pj[0] - pi[0]) * (py - pi[1])) / ((pj[1] - pi[1]) || 1e-12) + pi[0]);
    if (hit) inside = !inside;
  }
  return inside;
}

function closestPointOnSegment(pt: Point2D, a: readonly [number, number], b: readonly [number, number]): Point2D {
  const dx = b[0] - a[0]; const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-10) return { x: a[0], y: a[1] };
  const t = Math.max(0, Math.min(1, ((pt.x - a[0]) * dx + (pt.y - a[1]) * dy) / lenSq));
  return { x: a[0] + t * dx, y: a[1] + t * dy };
}

function closestBoundaryPoint(px: number, py: number, poly: readonly (readonly [number, number])[]): { readonly pt: Point2D; readonly distSq: number } {
  const first = poly[0];
  let bestPt: Point2D = first ? { x: first[0], y: first[1] } : { x: px, y: py };
  let bestDistSq = Infinity;
  const cursor = { x: px, y: py };
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (!a || !b) continue;
    const pt = closestPointOnSegment(cursor, a, b);
    const dSq = (px - pt.x) * (px - pt.x) + (py - pt.y) * (py - pt.y);
    if (dSq < bestDistSq) { bestDistSq = dSq; bestPt = pt; }
  }
  return { pt: bestPt, distSq: bestDistSq };
}

/** True when all 4 corners of grid tile `[wx, wx+1] x [wy, wy+1]` lie inside `polygon`. */
export function isTileFullyInsideBuilding(wx: number, wy: number, polygon: readonly (readonly [number, number])[]): boolean {
  const eps = 1e-3;
  return pointInOrOnPoly(wx + eps, wy + eps, polygon)
    && pointInOrOnPoly(wx + 1 - eps, wy + eps, polygon)
    && pointInOrOnPoly(wx + eps, wy + 1 - eps, polygon)
    && pointInOrOnPoly(wx + 1 - eps, wy + 1 - eps, polygon);
}

function isOutsidePaddedBox(pos: Point2D, poly: SolidBuildingPoly, pad: number): boolean {
  return pos.x < poly.minX - pad || pos.x > poly.maxX + pad || pos.y < poly.minY - pad || pos.y > poly.maxY + pad;
}

function applyZeroDistPush(pos: { x: number; y: number }, poly: SolidBuildingPoly, target: number): void {
  const cx = (poly.minX + poly.maxX) * 0.5;
  const cy = (poly.minY + poly.maxY) * 0.5;
  const mag = Math.hypot(pos.x - cx, pos.y - cy) || 1;
  pos.x += ((pos.x - cx) / mag) * target;
  pos.y += ((pos.y - cy) / mag) * target;
}

function resolveSinglePoly(pos: { x: number; y: number }, poly: SolidBuildingPoly, radius: number): boolean {
  if (isOutsidePaddedBox(pos, poly, radius + 0.1)) return false;
  const inside = pointInOrOnPoly(pos.x, pos.y, poly.polygon);
  const { pt, distSq } = closestBoundaryPoint(pos.x, pos.y, poly.polygon);
  if (!inside && distSq >= radius * radius) return false;
  const dist = Math.sqrt(distSq);
  const target = radius + 1e-4;
  if (dist <= 1e-6) { applyZeroDistPush(pos, poly, target); return true; }
  const sign = inside ? -1 : 1;
  pos.x = pt.x + ((pos.x - pt.x) / dist) * sign * target;
  pos.y = pt.y + ((pos.y - pt.y) / dist) * sign * target;
  return true;
}

const isPolyCollisionActive = (pos: Point2D, opts: { readonly zoneId: string; readonly enabled?: boolean | undefined }): boolean =>
  opts.enabled !== false && opts.zoneId === "overworld" && Math.abs(pos.x) <= 66 && Math.abs(pos.y) <= 66;

export function pushOutOfBuildingPolygons(
  pos: Point2D,
  opts: { readonly zoneId: string; readonly enabled?: boolean | undefined; readonly radius: number; readonly segX: number; readonly segY: number },
): Point2D {
  if (!isPolyCollisionActive(pos, opts)) return pos;
  const effR = opts.radius + Math.max(Math.abs(opts.segX), Math.abs(opts.segY)) * 0.45;
  const out = { x: pos.x, y: pos.y };
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (const poly of getSolidBuildingIndex().solid) moved = resolveSinglePoly(out, poly, effR) || moved;
    if (!moved) break;
  }
  return out;
}

function polyOverlapDepth(pos: Point2D, poly: SolidBuildingPoly, effR: number): number {
  if (isOutsidePaddedBox(pos, poly, effR)) return 0;
  const inside = pointInOrOnPoly(pos.x, pos.y, poly.polygon);
  const dist = Math.sqrt(closestBoundaryPoint(pos.x, pos.y, poly.polygon).distSq);
  return inside ? effR + dist : effR - dist;
}

export function maxBuildingPolygonOverlap(
  pos: Point2D,
  opts: { readonly zoneId: string; readonly enabled?: boolean | undefined; readonly radius: number; readonly segX: number; readonly segY: number },
): number {
  if (!isPolyCollisionActive(pos, opts)) return 0;
  const effR = opts.radius + Math.max(Math.abs(opts.segX), Math.abs(opts.segY)) * 0.45;
  let worst = 0;
  for (const poly of getSolidBuildingIndex().solid) worst = Math.max(worst, polyOverlapDepth(pos, poly, effR));
  return worst;
}
