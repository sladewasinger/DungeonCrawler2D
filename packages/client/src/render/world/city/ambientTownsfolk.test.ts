/** Unit checks for deterministic ambient townsfolk & critters [REQ-P14-25]. */
import { getHavenholdRaster } from "@dc2d/content";
import { isInHavenholdCity, isTownNavWalkable } from "@dc2d/engine";
import { describe, expect, it } from "vitest";
import { GOLDEN_AMBIENT_CRITTERS, GOLDEN_AMBIENT_WALKERS, sampleWalkerPose } from "./ambientTownsfolk.js";

describe("Ambient Townsfolk [REQ-P14-25]", () => {
  it("produces identical positions on walkable street tiles across clients with zero building clipping", () => {
    const r = getHavenholdRaster();
    for (const w of GOLDEN_AMBIENT_WALKERS) {
      const a = sampleWalkerPose(w, 42.5);
      const b = sampleWalkerPose(w, 42.5);
      expect(a).toEqual(b);
      expect(isInHavenholdCity(Math.floor(a.x), Math.floor(a.y))).toBe(true);
      for (let t = 0; t < 40; t += 2.5) {
        const p = sampleWalkerPose(w, t);
        expect(isTownNavWalkable(r, p.x, p.y), `${w.id} clipped at t=${t} (${p.x}, ${p.y})`).toBe(true);
      }
    }
    expect(GOLDEN_AMBIENT_WALKERS.length).toBeGreaterThanOrEqual(6);
    expect(GOLDEN_AMBIENT_CRITTERS.length).toBeGreaterThanOrEqual(6);
  });
});
