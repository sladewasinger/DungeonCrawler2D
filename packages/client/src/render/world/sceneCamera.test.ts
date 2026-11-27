/** Unit checks for camera join/zone-change instant snap detection [REQ-P14-49]. */
import { describe, expect, it } from "vitest";
import { shouldSnapCamera } from "./sceneCamera.js";

describe("Scene Camera Snap [REQ-P14-49]", () => {
  it("snaps on initial spawn, zone transitions, and large teleports instead of panning from 0,0", () => {
    expect(shouldSnapCamera({ initialized: false, prevZoneId: null, nextZoneId: "overworld", camX: 0.5, camY: 0.5, targetX: -32, targetY: -39 })).toBe(true);
    expect(shouldSnapCamera({ initialized: true, prevZoneId: "overworld", nextZoneId: "overworld", camX: -32, camY: -39, targetX: -31, targetY: -38.5 })).toBe(false);
    expect(shouldSnapCamera({ initialized: true, prevZoneId: "overworld", nextZoneId: "interior:guild", camX: 0, camY: 0, targetX: 6, targetY: 8 })).toBe(true);
    expect(shouldSnapCamera({ initialized: true, prevZoneId: "overworld", nextZoneId: "overworld", camX: 0, camY: 0, targetX: 25, targetY: 10 })).toBe(true);
  });
});
