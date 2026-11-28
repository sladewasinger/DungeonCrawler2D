/** Unit checks for Havenhold per-window emissive schedules [REQ-P14-36]. */
import { describe, expect, it } from "vitest";
import { computeWindowGlowAlpha, dayPhaseToHour } from "./windowLightSchedule.js";

describe("Window Light Schedules [REQ-P14-36]", () => {
  it("stays unlit at noon and lights up after dusk according to building schedule", () => {
    // 12:00 noon = dayPhase 0.5 (since 0 = 00:00, 0.25 = 06:00, 0.5 = 12:00, 0.75 = 18:00)
    expect(Math.round(dayPhaseToHour(0.5))).toBe(12);
    expect(computeWindowGlowAlpha("tavern-dusk", 0.5)).toBe(0);
    expect(computeWindowGlowAlpha("shop-evening", 0.5)).toBe(0);

    // 22:00 (dayPhase 22/24): tavern & evening residences lit, early closed shops fading out.
    expect(computeWindowGlowAlpha("tavern-dusk", 22 / 24)).toBeGreaterThan(0.5);
    expect(computeWindowGlowAlpha("residence-evening", 22 / 24)).toBeGreaterThan(0.5);
    expect(computeWindowGlowAlpha("shop-evening", 22 / 24)).toBe(0);
    expect(computeWindowGlowAlpha("sump-allnight", 0.1)).toBeGreaterThan(0.5);
  });
});
