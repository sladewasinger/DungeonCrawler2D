/** Havenhold reachability, terraces, staircases, and pond water crossings [REQ-P14-04][REQ-P14-05]. */
import { TOWN_SURFACES, cityAnchor, getActiveTownLayout, getHavenholdRaster } from "@dc2d/content";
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

  it("[REQ-P14-05] contains standalone east garden pond water and boardwalk pier without an outlet brook", () => {
    const pondIdx = TOWN_SURFACES.indexOf("canal-water");
    const brookIdx = TOWN_SURFACES.indexOf("river-water");
    const boardwalkIdx = TOWN_SURFACES.indexOf("boardwalk");
    let pondTiles = 0; let brookTiles = 0; let boardwalkTiles = 0;
    for (let i = 0; i < r.surface.length; i++) {
      if (r.inside[i] !== 1) continue;
      if (r.surface[i] === pondIdx) pondTiles++;
      if (r.surface[i] === brookIdx) brookTiles++;
      if (r.surface[i] === boardwalkIdx) boardwalkTiles++;
    }
    expect(pondTiles).toBeGreaterThan(80);
    expect(brookTiles).toBe(0);
    expect(boardwalkTiles).toBeGreaterThan(20);
  });
});
