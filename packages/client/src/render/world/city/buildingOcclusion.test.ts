/** Unit checks for building upper/roof occlusion fade & speed [REQ-P14-35]. */
import { describe, expect, it } from "vitest";
import { OCCLUDED_BUILDING_ALPHA, isActorBehindBuilding, stepOcclusionAlpha } from "./buildingOcclusion.js";

describe("Building Occlusion [REQ-P14-35]", () => {
  const box = { minX: -19, maxX: -8, minY: -22, maxY: -10, floors: 3 };

  it("detects when the player stands behind the building overhang vs at its front stoop", () => {
    expect(isActorBehindBuilding({ x: -13, y: -23.5 }, box)).toBe(true);
    expect(isActorBehindBuilding({ x: -13, y: -9.5 }, box)).toBe(false);
    expect(isActorBehindBuilding({ x: -6, y: -15 }, box)).toBe(false);
    expect(isActorBehindBuilding({ x: -19.1, y: -15 }, box)).toBe(false);
    expect(isActorBehindBuilding({ x: -7.9, y: -15 }, box)).toBe(false);
  });

  it("eases alpha to 0.35 within <= 150ms when occluded and restores to 1.0 when clear", () => {
    let a = 1.0;
    for (let i = 0; i < 9; i++) a = stepOcclusionAlpha(a, true, 1 / 60);
    expect(a).toBeCloseTo(OCCLUDED_BUILDING_ALPHA, 2);
    for (let i = 0; i < 9; i++) a = stepOcclusionAlpha(a, false, 1 / 60);
    expect(a).toBe(1.0);
  });
});
