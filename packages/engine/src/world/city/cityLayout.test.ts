/** Unit tests for Havenhold 256x256 city layout, roads, walls, gates, and districts. */
import { GroundKind, PropKind } from "@dc2d/contracts";
import { describe, expect, it } from "vitest";
import { generateChunk } from "../chunkGenerator.js";
import { WorldChunkCache, resolveMovement } from "../collision.js";
import { worldTileIndex } from "../types.js";
import { CITY_DISTRICTS, CITY_GATES, CITY_HERO_DOORS, isInHavenholdCity } from "./cityLayout.js";

describe("Havenhold 256x256 fortified city worldgen", () => {
  it("[REQ-P9-17] paints bespoke City ground kinds across Havenhold chunks", () => {
    const c0 = generateChunk(1337, 0, 0);
    const grounds = new Set(c0.ground);
    expect(grounds.has(GroundKind.CityPlazaStone)).toBe(true);
    expect(grounds.has(GroundKind.CityCobble)).toBe(true);
    const cGarden = generateChunk(1337, -1, 0);
    expect(new Set(cGarden.ground).has(GroundKind.CityGardenGrass)).toBe(true);
    const cWest = generateChunk(1337, -3, -2);
    expect(new Set(cWest.ground).has(GroundKind.CityWoodPlank)).toBe(true);
  });

  it("[REQ-P9-18] defines 8 districts, clear spawn, dais stairs, and Botanical Herb Garden", () => {
    expect(CITY_DISTRICTS).toHaveLength(8);
    expect(isInHavenholdCity(128, 128)).toBe(true);
    expect(isInHavenholdCity(129, 0)).toBe(false);
    const c0 = generateChunk(1337, 0, 0);
    expect(c0.ground[worldTileIndex(0, 0)]).toBe(GroundKind.CityPlazaStone);
    expect(c0.props.filter((p) => p.blocksMovement && Math.hypot(p.x, p.y) < 2)).toHaveLength(0);
    const cGarden = generateChunk(1337, -1, 0);
    const forage = cGarden.props.filter((p) => p.kind === PropKind.Wildflower || p.kind === PropKind.Bush);
    expect(forage.length).toBeGreaterThanOrEqual(7);
  });

  it("[REQ-P9-19] encloses perimeter with impassable CityWall and 4 Cardinal Gate apertures", () => {
    expect(CITY_GATES).toHaveLength(4);
    const cache = new WorldChunkCache(1337);
    const northWall = cache.propsNear(20.5, -127.5).filter((p) => p.kind === PropKind.CityWall);
    expect(northWall.length).toBeGreaterThan(0);
    let y = -126.2;
    for (let i = 0; i < 12; i++) {
      y = resolveMovement({ cache, x: 20.5, y, dx: 0, dy: -0.25, radius: 0.17, elevation: 0 }).y;
    }
    expect(y).toBeGreaterThan(-127.1);
    let gateY = -125.5;
    for (let i = 0; i < 20; i++) {
      gateY = resolveMovement({ cache, x: 0.5, y: gateY, dx: 0, dy: -0.25, radius: 0.17, elevation: 0 }).y;
    }
    expect(gateY).toBeLessThan(-129.0);
  });

  it("[REQ-P9-22][REQ-P9-24] stamps 6 hero shop doors, cutaway cottages, and plaza decor", () => {
    expect(CITY_HERO_DOORS).toHaveLength(6);
    const cache = new WorldChunkCache(1337);
    for (const door of CITY_HERO_DOORS) {
      const near = cache.propsNear(door.doorX, door.doorY);
      expect(near.some((p) => p.kind === PropKind.InteriorDoor)).toBe(true);
    }
    const plazaProps = cache.propsNear(0.5, -6.5);
    expect(plazaProps.some((p) => p.kind === PropKind.CityFountain)).toBe(true);
    const westProps = cache.propsNear(-90, -50);
    expect(westProps.some((p) => p.kind === PropKind.CottageRoof)).toBe(true);
  });
});
