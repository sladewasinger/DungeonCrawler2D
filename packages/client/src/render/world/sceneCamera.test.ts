/** Unit checks for camera join/zone-change snap detection and global prompt lift offsets [REQ-P14-49][REQ-P14-67]. */
import { describe, expect, it } from "vitest";
import { promptHeadOffsetTiles } from "../combat/pickups/worldPickups.js";
import { shouldSnapCamera } from "./sceneCamera.js";

describe("Scene Camera Snap & Prompt Offsets [REQ-P14-49][REQ-P14-67]", () => {
  it("snaps on initial spawn, zone transitions, and large teleports instead of panning from 0,0", () => {
    expect(shouldSnapCamera({ initialized: false, prevZoneId: null, nextZoneId: "overworld", camX: 0.5, camY: 0.5, targetX: -32, targetY: -39 })).toBe(true);
    expect(shouldSnapCamera({ initialized: true, prevZoneId: "overworld", nextZoneId: "overworld", camX: -32, camY: -39, targetX: -31, targetY: -38.5 })).toBe(false);
    expect(shouldSnapCamera({ initialized: true, prevZoneId: "overworld", nextZoneId: "interior:guild", camX: 0, camY: 0, targetX: 6, targetY: 8 })).toBe(true);
    expect(shouldSnapCamera({ initialized: true, prevZoneId: "overworld", nextZoneId: "overworld", camX: 0, camY: 0, targetX: 25, targetY: 10 })).toBe(true);
  });

  it("offsets [E] world prompts tightly above heads across NPCs, critters, doors & chests [REQ-P14-67]", () => {
    const enterDoor = "enter-door" as const;
    expect(promptHeadOffsetTiles("city-npc")).toBeGreaterThanOrEqual(1.2);
    expect(promptHeadOffsetTiles("city-npc")).toBeLessThanOrEqual(1.55);
    expect(promptHeadOffsetTiles(enterDoor)).toBeGreaterThanOrEqual(1.0);
    expect(promptHeadOffsetTiles("knock-door")).toBeGreaterThanOrEqual(1.0);
    expect(promptHeadOffsetTiles("chest")).toBeGreaterThanOrEqual(0.6);
    expect(promptHeadOffsetTiles("critter")).toBeGreaterThanOrEqual(0.35);
    expect(promptHeadOffsetTiles("city-npc")).toBeGreaterThan(promptHeadOffsetTiles(enterDoor));
    expect(promptHeadOffsetTiles(enterDoor)).toBeGreaterThan(promptHeadOffsetTiles("chest"));
    expect(promptHeadOffsetTiles("chest")).toBeGreaterThan(promptHeadOffsetTiles("critter"));
  });
});
