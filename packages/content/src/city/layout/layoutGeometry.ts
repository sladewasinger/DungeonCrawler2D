/** Pure 2D geometry helpers used to rasterize the town layout onto the tile grid. */
import type { LayoutPoint } from "./layoutTypes.js";

export interface TileBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export function pointInPolygon(px: number, py: number, poly: readonly LayoutPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i] as LayoutPoint;
    const [xj, yj] = poly[j] as LayoutPoint;
    const crosses = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

function distToSegment(pt: LayoutPoint, a: LayoutPoint, b: LayoutPoint): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / lenSq));
  return Math.hypot(pt[0] - (a[0] + t * dx), pt[1] - (a[1] + t * dy));
}

export function distToPolyline(px: number, py: number, pts: readonly LayoutPoint[]): number {
  if (pts.length === 1) {
    const only = pts[0] as LayoutPoint;
    return Math.hypot(px - only[0], py - only[1]);
  }
  const pt: LayoutPoint = [px, py];
  let best = Number.POSITIVE_INFINITY;
  for (let i = 1; i < pts.length; i++) {
    best = Math.min(best, distToSegment(pt, pts[i - 1] as LayoutPoint, pts[i] as LayoutPoint));
  }
  return best;
}

/** Inclusive tile box covering the given points expanded by `pad` tiles. */
export function tileBoxOf(pts: readonly LayoutPoint[], pad: number): TileBox {
  let x0 = Number.POSITIVE_INFINITY;
  let y0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y);
    x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return {
    x0: Math.floor(x0 - pad), y0: Math.floor(y0 - pad),
    x1: Math.ceil(x1 + pad), y1: Math.ceil(y1 + pad),
  };
}

export function segmentLength(a: LayoutPoint, b: LayoutPoint): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

/** Absolute turn angle in degrees between segment a->b and b->c. */
export function turnAngleDeg(a: LayoutPoint, b: LayoutPoint, c: LayoutPoint): number {
  const h1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const h2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
  let d = Math.abs(h2 - h1) * (180 / Math.PI);
  if (d > 180) d = 360 - d;
  return d;
}
