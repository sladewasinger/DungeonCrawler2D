/** Havenhold reachability, terraces, staircases, and pond water crossings [REQ-P14-04][REQ-P14-05]. */
import { cityAnchor, getActiveTownLayout, getHavenholdRaster } from "@dc2d/content";
import { describe, expect, it } from "vitest";
import { unreachableTargets } from "./townReachability.js";

describe("Havenhold reachability & verticality", () => {
  const r = getHavenholdRaster();
  const layout = getActiveTownLayout();

  it("[REQ-P14-04] reaches every door stoop and anchor from spawn", () => {
    expect(unreachableTargets(layout, r, cityAnchor("spawn"))).toEqual([]);
  });

  it("[REQ-P14-04] reaches every door stoop and anchor from all 3 gates", () => {
    for (const gate of ["gateGarrison", "gateMill", "gateBridge"]) {
      expect(unreachableTargets(layout, r, cityAnchor(gate)), gate).toEqual([]);
    }
  });

  it("[REQ-P14-05] spans elevation levels [0, 1, 2] joined by staircases", () => {
    const levels = new Set<number>();
    for (let i = 0; i < r.surface.length; i++) if (r.inside[i] === 1) levels.add(r.elevation[i] ?? 0);
    expect([...levels].sort()).toEqual([0, 1, 2]);
    expect(r.stairs.reduce((n, v) => n + v, 0)).toBeGreaterThan(0);
  });
});
