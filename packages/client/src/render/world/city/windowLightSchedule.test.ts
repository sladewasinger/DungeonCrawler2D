/** Unit checks for Havenhold per-window emissive schedules [REQ-P14-36]. */
import { describe, expect, it } from "vitest";
import { computeWindowGlowAlpha, dayPhaseToHour } from "./windowLightSchedule.js";

describe("Window Light Schedules [REQ-P14-36]", () => {
  it("stays unlit at noon and lights up after dusk according to building schedule", () => {
    expect(Math.round(dayPhaseToHour(0.25))).toBe(12);
    expect(computeWindowGlowAlpha("tavern-dusk", 0.25)).toBe(0);
    expect(computeWindowGlowAlpha("shop-evening", 0.25)).toBe(0);

    // 22:00 (~dayPhase 0.667): tavern & evening residences lit, early closed shops fading out.
    expect(computeWindowGlowAlpha("tavern-dusk", 0.67)).toBeGreaterThan(0.5);
    expect(computeWindowGlowAlpha("residence-evening", 0.67)).toBeGreaterThan(0.5);
    expect(computeWindowGlowAlpha("shop-evening", 0.67)).toBe(0);
    expect(computeWindowGlowAlpha("sump-allnight", 0.85)).toBeGreaterThan(0.5);
  });
});
