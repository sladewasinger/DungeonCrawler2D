/** Havenhold organic street-network rules [REQ-P14-03]. */
import { HAVENHOLD_LAYOUT, rasterizeTownLayout } from "@dc2d/content";
import { describe, expect, it } from "vitest";
import { measureStreetRules } from "./townLayoutMetrics.js";

describe("Havenhold street network rules", () => {
  const report = measureStreetRules(HAVENHOLD_LAYOUT, rasterizeTownLayout(HAVENHOLD_LAYOUT));

  it("[REQ-P14-03] bends every street within 14 tiles (or at a junction)", () => {
    expect(report.straightRunViolations).toEqual([]);
  });

  it("[REQ-P14-03] allows at most 2 intentional 4-way crossings", () => {
    expect(report.fourWayCrossings).toBeLessThanOrEqual(2);
  });

  it("[REQ-P14-03] has >= 12 alleys with >= 4 dead-ends and >= 3 under arches", () => {
    expect(report.alleyCount).toBeGreaterThanOrEqual(12);
    expect(report.deadEndAlleys).toBeGreaterThanOrEqual(4);
    expect(report.underArchAlleys).toBeGreaterThanOrEqual(3);
  });

  it("[REQ-P14-03] keeps <= 4 plazas, each <= 14x14", () => {
    expect(report.plazaCount).toBeLessThanOrEqual(4);
    expect(report.oversizePlazas).toEqual([]);
  });

  it("[REQ-P14-03] forms >= 6 independent loops so no district needs backtracking", () => {
    expect(report.loopCount).toBeGreaterThanOrEqual(6);
  });
});
