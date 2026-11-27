/** Unit tests for elevated terrain strip cliff-seam resolution beside buildings [REQ-P14-55]. */
import { WorldChunkCache } from "@dc2d/engine";
import { describe, expect, it } from "vitest";
import { effectiveTerrainElevation } from "./cliffStrips.js";

describe("Cliff Strip Terrain Elevation", () => {
  it("strips greybox +2 structure lift on buildings so terrace cliffs render cleanly beside lower buildings", () => {
    const cache = new WorldChunkCache(1337);
    cache.setFloorNumber(1);
    const northTerrace = cache.tileAt(1, 14);
    const gutterNorthTile = cache.tileAt(1, 15);
    expect(northTerrace.elevation).toBe(2);
    expect(gutterNorthTile.elevation).toBe(3);
    expect(effectiveTerrainElevation(cache, 1, 14)).toBe(2);
    expect(effectiveTerrainElevation(cache, 1, 15)).toBe(1);
  });
});
