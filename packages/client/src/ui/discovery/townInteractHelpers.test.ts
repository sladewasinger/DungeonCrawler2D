/** Regression tests ensuring town locked doors derive dynamically from the active town map (no ghost legacy doors). */
import { HAVENHOLD_LAYOUT, getActiveTownLayout, rasterizeTownLayout, setActiveTownLayoutOverride } from "@dc2d/content";
import type { PlayerSnapshot } from "@dc2d/engine";
import { describe, expect, it } from "vitest";
import { findNearbyLockedDoor, findNearbyPettableCritter, findNearbyTownReadable } from "./townInteractHelpers.js";

function playerAt(x: number, y: number): PlayerSnapshot {
  return { id: "p1", x, y } as PlayerSnapshot;
}

describe("townInteractHelpers dynamic door lookup", () => {
  it("never returns ghost locked doors removed from the active town map", () => {
    const bellTower = HAVENHOLD_LAYOUT.buildings.find((b) => b.id === "havenhold-bell-tower");
    const door = bellTower?.doors[0];
    expect(door).toBeDefined();
    if (!door) return;
    const match = findNearbyLockedDoor("overworld", playerAt(door.x + 0.5, door.y + 0.5));
    expect(match?.buildingId).not.toBe("havenhold-bell-tower");
  });

  it("matches only non-enterable building doors defined on the active town layout and updates on override", () => {
    const active = getActiveTownLayout();
    const lockedIds = new Set(active.buildings.filter((b) => !b.enterable).map((b) => b.id));
    const sampleLocked = active.buildings.find((b) => !b.enterable && b.doors.length > 0);
    if (sampleLocked?.doors[0]) {
      const hit = findNearbyLockedDoor("overworld", playerAt(sampleLocked.doors[0].x + 0.5, sampleLocked.doors[0].y + 0.5));
      expect(hit).not.toBeNull();
      expect(lockedIds.has(hit!.buildingId)).toBe(true);
    }

    const customLayout = {
      ...active,
      buildings: [
        {
          id: "test-custom-shack",
          name: "Custom Shack",
          district: "lantern-market" as const,
          use: "residence" as const,
          enterable: false,
          rect: [40, 40, 44, 44] as const,
          doors: [{ x: 42, y: 44, facing: "south" as const, lock: "key-locked" as const }],
          elevation: 0,
          floors: 1 as const,
          roofColor: "#8b4513",
          polygon: [[40, 40], [44, 40], [44, 44], [40, 44]] as const,
        },
      ],
    };

    try {
      setActiveTownLayoutOverride({ layout: customLayout, raster: rasterizeTownLayout(customLayout) });
      const hit = findNearbyLockedDoor("overworld", playerAt(42.5, 44.5));
      expect(hit?.buildingId).toBe("test-custom-shack");
      expect(hit?.name).toBe("Custom Shack");
    } finally {
      setActiveTownLayoutOverride(null);
    }
  });

  it("gates overworld readables to active Newbury props and snaps coordinates to the backing prop", () => {
    expect(findNearbyTownReadable("overworld", playerAt(25.0, -6.8))).toBeNull();
    expect(findNearbyTownReadable("overworld", playerAt(-17.5, 15.2))).toBeNull();
    expect(findNearbyTownReadable("overworld", playerAt(-2.0, -36.0))).toBeNull();

    const founder = findNearbyTownReadable("overworld", playerAt(-2.0, -33.5));
    expect(founder?.id).toBe("plaque-founder");
    expect(founder?.x).toBe(-2);
    expect(founder?.y).toBe(-33.5);
    expect(findNearbyTownReadable("overworld", playerAt(-2.0, -35.0))).toBeNull();
    expect(findNearbyLockedDoor("overworld", playerAt(42.5, 45.5))).toBeNull();
    expect(findNearbyPettableCritter("overworld", playerAt(-1.0, 2.0), 0)).toBeNull();
  });
});
