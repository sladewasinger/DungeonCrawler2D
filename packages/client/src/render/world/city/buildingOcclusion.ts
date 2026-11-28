/** Pure building-roof occlusion and fade timing helpers [REQ-P14-35]. */

export interface BuildingOcclusionBox {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly floors: number;
  readonly footprint?: readonly (readonly [number, number])[] | undefined;
}

export const OCCLUDED_BUILDING_ALPHA = 0.35;
const OCCLUSION_FADE_MS = 150;

/** Computes vertical [minY, maxY] slice of a footprint polygon at X using edge crossings. */
export function polygonYRangeAtX(
  poly: readonly (readonly [number, number])[], x: number,
): { readonly minY: number; readonly maxY: number } | null {
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const dx = b[0] - a[0];
    if (Math.abs(dx) < 1e-6) {
      if (Math.abs(x - a[0]) <= 0.08) { minY = Math.min(minY, a[1], b[1]); maxY = Math.max(maxY, a[1], b[1]); }
      continue;
    }
    if (x < Math.min(a[0], b[0]) - 1e-6 || x > Math.max(a[0], b[0]) + 1e-6) continue;
    const t = Math.max(0, Math.min(1, (x - a[0]) / dx));
    const iy = a[1] + t * (b[1] - a[1]);
    minY = Math.min(minY, iy);
    maxY = Math.max(maxY, iy);
  }
  return minY <= maxY ? { minY, maxY } : null;
}

/** Computes actor sort-Y strictly south of `b.maxY` when standing inside a polygonal L-cutout or chamfer notch. */
export function actorPolygonFrontSortY(
  actor: { readonly x: number; readonly y: number },
  b: Pick<BuildingOcclusionBox, "minX" | "maxX" | "maxY" | "footprint">,
): number | null {
  if (!b.footprint || b.footprint.length < 3 || actor.y >= b.maxY) return null;
  if (actor.x < b.minX - 0.35 || actor.x > b.maxX + 0.35) return null;
  const px = Math.max(b.minX, Math.min(b.maxX, actor.x));
  const yr = polygonYRangeAtX(b.footprint, px);
  return yr && actor.y >= yr.maxY - 0.15 ? b.maxY + 0.18 : null;
}

/** True when an actor stands behind a building's projected upper walls & roof envelope. */
export function isActorBehindBuilding(
  actor: { readonly x: number; readonly y: number },
  b: BuildingOcclusionBox,
): boolean {
  if (actor.x < b.minX + 0.2 || actor.x > b.maxX - 0.2) return false;
  const yr = b.footprint && b.footprint.length >= 3 ? polygonYRangeAtX(b.footprint, actor.x) : null;
  const topY = yr ? yr.minY : b.minY;
  const botY = yr ? yr.maxY : b.maxY;
  const roofReachNorth = Math.min(5.2, 1.45 + b.floors * 1.15);
  return actor.y < botY - 0.35 && actor.y >= topY - roofReachNorth;
}

/** Eases current alpha toward `0.35` when occluded or `1.0` when clear within `<= 150ms`. */
export function stepOcclusionAlpha(current: number, occluded: boolean, dtSec: number): number {
  const target = occluded ? OCCLUDED_BUILDING_ALPHA : 1.0;
  if (Math.abs(target - current) < 0.005) return target;
  const rate = (1.0 - OCCLUDED_BUILDING_ALPHA) / (OCCLUSION_FADE_MS / 1000);
  const step = Math.min(Math.abs(target - current), rate * Math.max(0.016, dtSec));
  return current + Math.sign(target - current) * step;
}
