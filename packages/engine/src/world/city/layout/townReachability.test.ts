/** Havenhold reachability, terraces, connectors, and water crossings [REQ-P14-04][REQ-P14-05]. */
import { HAVENHOLD_LAYOUT, TOWN_SURFACES, cityAnchor, getHavenholdRaster } from "@dc2d/content";
import { describe, expect, it } from "vitest";
import { unreachableTargets } from "./townReachability.js";

const countKind = (kind: string): number => HAVENHOLD_LAYOUT.streets.filter((s) => s.kind === kind).length;

describe("Havenhold reachability & verticality", () => {
  const r = getHavenholdRaster();

  it("[REQ-P14-04] reaches every door stoop and anchor from spawn", () => {
    expect(unreachableTargets(HAVENHOLD_LAYOUT, r, cityAnchor("spawn"))).toEqual([]);
  });

  it("[REQ-P14-04] reaches every door stoop and anchor from all 3 gates", () => {
    for (const gate of ["gateGarrison", "gateMill", "gateBridge"]) {
      expect(unreachableTargets(HAVENHOLD_LAYOUT, r, cityAnchor(gate)), gate).toEqual([]);
    }
  });

  it("[REQ-P14-05] spans 3 dry terrace levels above moat water joined by >= 6 stairways, >= 2 ramps, and 1 funicular", () => {
    const levels = new Set<number>();
    for (let i = 0; i < r.surface.length; i++) if (r.inside[i] === 1) levels.add(r.elevation[i] ?? 0);
    expect([...levels].sort()).toEqual([0, 1, 2, 3]);
    expect(countKind("stair")).toBeGreaterThanOrEqual(6);
    expect(countKind("ramp")).toBeGreaterThanOrEqual(2);
    expect(countKind("funicular")).toBe(1);
    expect(r.stairs.reduce((n, v) => n + v, 0)).toBeGreaterThan(0);
  });

  it("[REQ-P14-05] has a river, 2-3 canals, and >= 5 bridges in stone, wood, and iron", () => {
    expect(HAVENHOLD_LAYOUT.water.filter((w) => w.kind === "river")).toHaveLength(1);
    const canals = HAVENHOLD_LAYOUT.water.filter((w) => w.kind === "canal").length;
    expect(canals).toBeGreaterThanOrEqual(2);
    expect(canals).toBeLessThanOrEqual(3);
    const bridges = HAVENHOLD_LAYOUT.streets.filter((s) => s.kind === "bridge");
    expect(bridges.length).toBeGreaterThanOrEqual(5);
    expect(bridges.filter((b) => b.surface === "embankment").length).toBeGreaterThanOrEqual(3);
    expect(bridges.some((b) => b.surface === "boardwalk")).toBe(true);
    expect(bridges.some((b) => b.surface === "iron-grate")).toBe(true);
    expect(TOWN_SURFACES).toContain("canal-water");
  });
});
