/** Regression tests ensuring town locked doors derive dynamically from the active town map (no ghost legacy doors). */
import {
  HAVENHOLD_LAYOUT, STATIC_TOWN_READABLES, decodeTownMapToRaster, getActiveBuildingCatalog,
  getActiveTownLayout, getActiveTownMap, rasterizeTownLayout, setActiveTownLayoutOverride, setActiveTownMapOverride,
} from "@dc2d/content";
import type { PlayerSnapshot } from "@dc2d/engine";
import { WorldChunkCache } from "@dc2d/engine";
import { describe, expect, it } from "vitest";
import { findNearbyLockedDoor, findNearbyTownReadable, npcInteractRadiusTiles } from "./townInteractHelpers.js";
import { resolveWorldInteractPrompt } from "./poiPromptHelper.js";

const Z_TAVERN = "interior:tavern";
const BARNABY_ID = "barkeep-barnaby";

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
    const baseMap = getActiveTownMap();
    const baseRaster = decodeTownMapToRaster(baseMap, getActiveBuildingCatalog());
    const sample = STATIC_TOWN_READABLES.find((r) => r.zoneId === "overworld")!;
    expect(sample).toBeDefined();

    try {
      setActiveTownMapOverride({ doc: { ...baseMap, props: [] }, raster: baseRaster });
      expect(findNearbyTownReadable("overworld", playerAt(sample.x, sample.y))).toBeNull();

      const shiftedX = sample.x + 0.25;
      const shiftedY = sample.y + 0.15;
      setActiveTownMapOverride({
        doc: {
          ...baseMap,
          props: [{ id: "test-readable-prop", kitPath: "prop-sign", x: shiftedX, y: shiftedY, elevation: 0, layer: "ysort" }],
        },
        raster: baseRaster,
      });
      const hit = findNearbyTownReadable("overworld", playerAt(sample.x, sample.y));
      expect(hit?.id).toBe(sample.id);
      expect(hit?.x).toBe(shiftedX);
      expect(hit?.y).toBe(shiftedY);
    } finally {
      setActiveTownMapOverride(null);
    }
  });

  it("gives interior shopkeepers larger reach across counters inside their shop only", () => {
    expect(npcInteractRadiusTiles(BARNABY_ID, Z_TAVERN)).toBe(3.0);
    expect(npcInteractRadiusTiles(BARNABY_ID, "overworld")).toBe(1.25);
    expect(npcInteractRadiusTiles("npc-pip", Z_TAVERN)).toBe(1.25);

    const tavernCache = new WorldChunkCache(1337, { zoneId: Z_TAVERN });
    const standingAcrossBar = { id: "p1", x: 7.5, y: 6.1, elevation: 0, facingX: 0, facingY: -1 } as PlayerSnapshot;
    const hit = resolveWorldInteractPrompt({
      nearestChest: undefined,
      nearestLoot: undefined,
      local: standingAcrossBar,
      cache: tavernCache,
      cityNpcs: [
        {
          id: BARNABY_ID, name: "Barnaby", title: "Saloonkeeper", role: "barkeep",
          x: 7.5, y: 3.85, facingX: 0, facingY: 1, moving: false, zoneId: Z_TAVERN,
          appearance: { body: "male", skin: "warm", eyeColor: "brown", hairStyle: "bald", hairColor: "brown" },
          voiceId: BARNABY_ID,
        },
      ],
    });
    expect(hit?.cityNpc?.id).toBe(BARNABY_ID);
    expect(hit?.label).toContain("Barnaby");
  });
});
