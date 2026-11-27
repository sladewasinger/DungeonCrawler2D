/** Pure building-roof occlusion and fade timing helpers [REQ-P14-35]. */

export interface BuildingOcclusionBox {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly floors: number;
}

export const OCCLUDED_BUILDING_ALPHA = 0.35;
const OCCLUSION_FADE_MS = 150;

/** True when an actor stands behind a building's projected upper walls & roof envelope. */
export function isActorBehindBuilding(
  actor: { readonly x: number; readonly y: number },
  b: BuildingOcclusionBox,
): boolean {
  const roofReachNorth = Math.min(5.2, 1.45 + b.floors * 1.15);
  return actor.x >= b.minX + 0.2 && actor.x <= b.maxX - 0.2
    && actor.y < b.maxY - 0.35 && actor.y >= b.minY - roofReachNorth;
}

/** Eases current alpha toward `0.35` when occluded or `1.0` when clear within `<= 150ms`. */
export function stepOcclusionAlpha(current: number, occluded: boolean, dtSec: number): number {
  const target = occluded ? OCCLUDED_BUILDING_ALPHA : 1.0;
  if (Math.abs(target - current) < 0.005) return target;
  const rate = (1.0 - OCCLUDED_BUILDING_ALPHA) / (OCCLUSION_FADE_MS / 1000);
  const step = Math.min(Math.abs(target - current), rate * Math.max(0.016, dtSec));
  return current + Math.sign(target - current) * step;
}
