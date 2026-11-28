/** Unit checks for deterministic ambient critters inside Havenhold [REQ-P14-25]. */
import { TOWN_SURFACES, getHavenholdRaster, rasterIndexOf } from "@dc2d/content";
import { isInHavenholdCity, isTownNavWalkable } from "@dc2d/engine";
import { describe, expect, it } from "vitest";
import { GOLDEN_AMBIENT_CRITTERS, GOLDEN_AMBIENT_WALKERS } from "./ambientTownsfolk.js";

describe("Ambient Townsfolk [REQ-P14-25]", () => {
  it("removes non-interactable ambient walkers and keeps critters on valid inside tiles", () => {
    expect(GOLDEN_AMBIENT_WALKERS).toHaveLength(0);
    expect(GOLDEN_AMBIENT_CRITTERS.length).toBeGreaterThanOrEqual(6);
    const r = getHavenholdRaster();
    for (const c of GOLDEN_AMBIENT_CRITTERS) {
      expect(isInHavenholdCity(Math.floor(c.homeX), Math.floor(c.homeY)), c.id).toBe(true);
      const sf = TOWN_SURFACES[r.surface[rasterIndexOf(r, Math.floor(c.homeX), Math.floor(c.homeY))] ?? 255] ?? "";
      if (c.species === "duck") {
        expect(sf.endsWith("water"), c.id).toBe(true);
      } else {
        expect(isTownNavWalkable(r, c.homeX, c.homeY), `${c.id}@${c.homeX},${c.homeY}:${sf}`).toBe(true);
      }
    }
  });
});
