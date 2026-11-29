/** Unit tests for the 128x128 Havenhold town layout, gates, districts, and greybox chunks. */
import { cityAnchor } from "@dc2d/content";
import { GROUND_KIND_VALUES, GroundKind, PropKind } from "@dc2d/contracts";
import { describe, expect, it } from "vitest";
import { generateChunk } from "../chunkGenerator.js";
import { WorldChunkCache, resolveMovement } from "../collision.js";
import { worldToChunkCoord } from "../types.js";
import { CITY_DISTRICTS, CITY_GATES, CITY_HERO_DOORS, getHavenholdSpawn, isInHavenholdCity } from "./cityLayout.js";

describe("Havenhold 128x128 town worldgen", () => {
  it("[REQ-P9-17][REQ-P14-07] paints authored town ground kinds across Havenhold chunks", () => {
    const spawn = getHavenholdSpawn();
    const chunk = generateChunk(1337, worldToChunkCoord(Math.floor(spawn.x)), worldToChunkCoord(Math.floor(spawn.y)));
    expect(chunk.ground.length).toBeGreaterThan(0);
    const validGrounds = new Set<number>(GROUND_KIND_VALUES);
    expect(chunk.ground.every((ground) => validGrounds.has(ground))).toBe(true);
  });

  it("[REQ-P9-18][REQ-P14-06][REQ-P14-39] defines 7 districts, clear spawn, and authored town outline", () => {
    const uniqueDistricts = new Set(CITY_DISTRICTS.map((d) => d.name.includes("Gate") ? "gate-quarters" : d.id));
    expect(uniqueDistricts.size).toBe(7);
    const spawn = getHavenholdSpawn();
    expect(isInHavenholdCity(spawn.x, spawn.y)).toBe(true);
    expect(isInHavenholdCity(70, 0)).toBe(false);
    const cache = new WorldChunkCache(1337);
    const blockers = cache.propsNear(spawn.x, spawn.y).filter((p) => p.blocksMovement && Math.hypot(p.x - spawn.x, p.y - spawn.y) < 2);
    expect(blockers).toHaveLength(0);
  });

  it("[REQ-P9-19][REQ-P14-04] exposes 3 gate roads exiting into elevation-0 wilderness and re-entering smoothly", () => {
    expect(CITY_GATES).toHaveLength(3);
    const cache = new WorldChunkCache(1337);
    const [bridgeX, bridgeY] = cityAnchor("gateBridge");
    const [garrisonX, garrisonY] = cityAnchor("gateGarrison");
    const [millX, millY] = cityAnchor("gateMill");
    const paths: readonly { readonly x: number; readonly startY: number; readonly dx: number; readonly dy: number; readonly exitCheck: (x: number, y: number) => boolean }[] = [
      { x: bridgeX, startY: bridgeY - 2, dx: 0, dy: 0.25, exitCheck: (_x, y) => y > 64 },
      { x: garrisonX, startY: garrisonY + 7, dx: 0, dy: -0.25, exitCheck: (_x, y) => y < -64 },
      { x: millX + 6, startY: millY, dx: -0.25, dy: 0, exitCheck: (x) => x < -64 },
    ];
    for (const p of paths) {
      let x = p.x;
      let y = p.startY;
      let elev = cache.tileAt(Math.floor(x), Math.floor(y)).elevation;
      for (let i = 0; i < 45; i++) {
        const res = resolveMovement({ cache, x, y, dx: p.dx, dy: p.dy, radius: 0.17, elevation: elev });
        x = res.x; y = res.y; elev = res.elevation;
      }
      expect(p.exitCheck(x, y)).toBe(true);
      expect(elev).toBe(0);
      for (let i = 0; i < 45; i++) {
        const res = resolveMovement({ cache, x, y, dx: -p.dx, dy: -p.dy, radius: 0.17, elevation: elev });
        x = res.x; y = res.y; elev = res.elevation;
      }
      expect(isInHavenholdCity(x, y)).toBe(true);
      expect(Math.hypot(x - p.x, y - p.startY)).toBeLessThan(1.5);
    }
  });

  it("[REQ-P9-22][REQ-P9-24][REQ-P14-15] stamps 6 hero shop doors and the Lantern Market clock fountain", () => {
    expect(CITY_HERO_DOORS).toHaveLength(6);
    const cache = new WorldChunkCache(1337);
    for (const door of CITY_HERO_DOORS) {
      expect(cache.propsNear(door.doorX, door.doorY).some((p) => p.kind === PropKind.InteriorDoor)).toBe(true);
      const ret = cache.tileAt(Math.floor(door.returnX), Math.floor(door.returnY));
      expect([GroundKind.BuildingRoof, GroundKind.TownWall, GroundKind.DeepWater]).not.toContain(ret.ground);
      expect(ret.elevation).toBeLessThanOrEqual(3);
    }
    const [fx, fy] = cityAnchor("clockFountain");
    expect(cache.propsNear(fx, fy).some((p) => p.kind === PropKind.CityFountain)).toBe(true);
  });
});
