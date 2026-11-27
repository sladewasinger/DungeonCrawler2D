/** Unit checks for ceiling chandelier parallax and distortion-free sway [REQ-P14-65]. */
import { describe, expect, it } from "vitest";
import { computeCeilingParallaxPose } from "./interiorFurnishingLayer.js";

describe("Ceiling Fixture Parallax & Sway [REQ-P14-65]", () => {
  it("shifts ceiling chandeliers faster than floor space as camera pans and never changes scale", () => {
    const centered = computeCeilingParallaxPose({ baseX: 128, baseY: 96, camX: 128, camY: 96, timeSec: 0, phase: 0 });
    expect(centered.fixtureX).toBeCloseTo(128, 3);
    expect(centered.fixtureY).toBeCloseTo(96, 3);
    expect(centered.chainY).toBeCloseTo(88, 3);

    const pannedLeft = computeCeilingParallaxPose({ baseX: 128, baseY: 96, camX: 80, camY: 76, timeSec: 0, phase: 0 });
    // Camera moved left (-48px), so closer ceiling moves further right than baseX (128 + 48 * 0.22)
    expect(pannedLeft.fixtureX).toBeGreaterThan(128);
    expect(pannedLeft.fixtureY).toBeGreaterThan(96);
    expect(pannedLeft.chainX).toBeGreaterThan(pannedLeft.fixtureX);

    const swayed = computeCeilingParallaxPose({ baseX: 128, baseY: 96, camX: 128, camY: 96, timeSec: Math.PI / 1.8, phase: 0 });
    expect(Math.abs(swayed.fixtureX - 128)).toBeGreaterThan(1.0);
    expect(Math.abs(swayed.rotation)).toBeGreaterThan(0.01);
    expect(swayed.fixtureY).toBeCloseTo(96, 5);
  });
});
