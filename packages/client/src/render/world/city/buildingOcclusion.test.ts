/** Unit checks for building upper/roof occlusion fade & speed [REQ-P14-35]. */
import { describe, expect, it } from "vitest";
import { OCCLUDED_BUILDING_ALPHA, isActorBehindBuilding, polygonYRangeAtX, stepOcclusionAlpha } from "./buildingOcclusion.js";

describe("Building Occlusion [REQ-P14-35]", () => {
  const box = { minX: -19, maxX: -8, minY: -22, maxY: -10, floors: 3 };

  it("detects when the player stands behind the building overhang vs at its front stoop", () => {
    expect(isActorBehindBuilding({ x: -13, y: -23.5 }, box)).toBe(true);
    expect(isActorBehindBuilding({ x: -13, y: -9.5 }, box)).toBe(false);
    expect(isActorBehindBuilding({ x: -6, y: -15 }, box)).toBe(false);
    expect(isActorBehindBuilding({ x: -19.1, y: -15 }, box)).toBe(false);
    expect(isActorBehindBuilding({ x: -7.9, y: -15 }, box)).toBe(false);
  });

  it("uses exact diagonal footprint south edge so chamfered diagonal walls never false-occlude", () => {
    const diag = {
      minX: -43, maxX: -35, minY: 4, maxY: 12, floors: 2,
      footprint: [[-43, 4], [-35, 4], [-35, 12], [-43, 8]] as const,
    };
    const yrLeft = polygonYRangeAtX(diag.footprint, -40);
    expect(yrLeft?.maxY).toBeCloseTo(9.5, 4);
    expect(isActorBehindBuilding({ x: -40, y: 9.8 }, diag)).toBe(false);
    expect(isActorBehindBuilding({ x: -40, y: 2.5 }, diag)).toBe(true);
  });

  it("eases alpha to 0.35 within <= 150ms when occluded and restores to 1.0 when clear", () => {
    let a = 1.0;
    for (let i = 0; i < 9; i++) a = stepOcclusionAlpha(a, true, 1 / 60);
    expect(a).toBeCloseTo(OCCLUDED_BUILDING_ALPHA, 2);
    for (let i = 0; i < 9; i++) a = stepOcclusionAlpha(a, false, 1 / 60);
    expect(a).toBe(1.0);
  });
});
