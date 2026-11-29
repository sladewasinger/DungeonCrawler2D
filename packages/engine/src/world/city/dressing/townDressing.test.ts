/** Unit verification of deterministic Havenhold Golden Block dressing & decals [REQ-P14-08][REQ-P14-14]. */
import { describe, expect, it } from "vitest";
import { getGoldenBlockBuildings } from "./goldenBlock.js";
import { generateChunkGroundDecals, generateChunkKitDressing } from "./townDressing.js";

const CHUNK_COORDS: readonly (readonly [number, number])[] = [-2, -1, 0, 1].flatMap(
  (cy) => [-2, -1, 0, 1].map((cx) => [cx, cy] as const),
);

describe("Havenhold Town Dressing [REQ-P14-08][REQ-P14-14]", () => {
  it("[REQ-P14-14] generates deterministic props with valid coordinates and kit paths", () => {
    const passA = CHUNK_COORDS.flatMap(([cx, cy]) => generateChunkKitDressing(cx, cy));
    const passB = CHUNK_COORDS.flatMap(([cx, cy]) => generateChunkKitDressing(cx, cy));
    expect(passA).toEqual(passB);
    expect(getGoldenBlockBuildings().length).toBeGreaterThanOrEqual(6);
    for (const p of passA) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
      expect(p.id.length).toBeGreaterThan(0);
      expect(p.kitPath.length).toBeGreaterThan(0);
    }
  });

  it("[REQ-P14-08] generates deterministic ground decals with finite coordinates", () => {
    const decalsA = CHUNK_COORDS.flatMap(([cx, cy]) => generateChunkGroundDecals(cx, cy));
    const decalsB = CHUNK_COORDS.flatMap(([cx, cy]) => generateChunkGroundDecals(cx, cy));
    expect(decalsA).toEqual(decalsB);
    for (const d of decalsA) {
      expect(Number.isFinite(d.x)).toBe(true);
      expect(Number.isFinite(d.y)).toBe(true);
      expect(d.kind.length).toBeGreaterThan(0);
    }
  });
});
