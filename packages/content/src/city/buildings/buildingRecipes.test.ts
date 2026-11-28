/** Unit verification of Havenhold building recipes [REQ-P14-10][REQ-P14-11][REQ-P14-12]. */
import { describe, expect, it } from "vitest";
import { HAVENHOLD_LAYOUT } from "../layout/havenholdLayout.js";
import { HAVENHOLD_RECIPES, buildHavenholdRecipes, getBuildingRecipe } from "./havenholdRecipes.js";

function bboxOf(poly: readonly (readonly [number, number])[]) {
  const xs = poly.map((p) => p[0]); const ys = poly.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

function withinThreeTiles(a: readonly (readonly [number, number])[], b: readonly (readonly [number, number])[]): boolean {
  const ba = bboxOf(a); const bb = bboxOf(b);
  const gapX = Math.max(0, bb.minX - ba.maxX, ba.minX - bb.maxX);
  const gapY = Math.max(0, bb.minY - ba.maxY, ba.minY - bb.maxY);
  return Math.hypot(gapX, gapY) <= 3;
}

describe("Havenhold Building Recipes", () => {
  it("[REQ-P14-10] matches every layout building and stays in sync with havenholdRecipes.json", () => {
    const built = buildHavenholdRecipes();
    expect(HAVENHOLD_RECIPES).toHaveLength(HAVENHOLD_LAYOUT.buildings.length);
    expect(HAVENHOLD_RECIPES).toEqual(built);
    for (const b of HAVENHOLD_LAYOUT.buildings) expect(getBuildingRecipe(b.id)).toBeDefined();
  });

  it("[REQ-P14-11] gives every neighbor within 3 tiles a distinct tuple and keeps >= 25 silhouettes", () => {
    const silhouettes = new Set<string>();
    for (let i = 0; i < HAVENHOLD_RECIPES.length; i++) {
      const a = HAVENHOLD_RECIPES[i]!;
      const box = bboxOf(a.footprint);
      silhouettes.add(`${box.maxX - box.minX}x${box.maxY - box.minY}:${a.footprint.length}:${a.roofStyle}:${a.floors}`);
      const sigA = `${a.roofStyle}|${a.roofMaterial}|${a.wallMaterial}|${a.floors}`;
      for (let j = i + 1; j < HAVENHOLD_RECIPES.length; j++) {
        const b = HAVENHOLD_RECIPES[j]!;
        if (!withinThreeTiles(a.footprint, b.footprint)) continue;
        const sigB = `${b.roofStyle}|${b.roofMaterial}|${b.wallMaterial}|${b.floors}`;
        expect(sigA, `${a.id} matches nearby neighbor ${b.id}`).not.toBe(sigB);
      }
    }
    expect(silhouettes.size).toBeGreaterThanOrEqual(25);
  });

  it("[REQ-P14-12] assigns unique signage to every enterable building and occlusion layers", () => {
    const signs = new Set<string>();
    for (const b of HAVENHOLD_LAYOUT.buildings) {
      if (!b.enterable) continue;
      const r = getBuildingRecipe(b.id);
      const sign = r?.signage ?? "";
      expect(sign).not.toBe("");
      expect(signs.has(sign)).toBe(false);
      signs.add(sign);
      expect(r?.occlusionLayers).toEqual(expect.arrayContaining(["base", "roof"]));
    }
  });
});
