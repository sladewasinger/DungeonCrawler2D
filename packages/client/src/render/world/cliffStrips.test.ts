/** Unit tests for elevated terrain strip cliff-seam resolution beside buildings [REQ-P14-55]. */
import { WorldChunkCache } from "@dc2d/engine";
import { describe, expect, it } from "vitest";
import { effectiveTerrainElevation } from "./cliffStrips.js";

describe("Cliff Strip Terrain Elevation", () => {
  it("strips greybox +2 structure lift on buildings so terrace cliffs render cleanly beside lower buildings", () => {
    const cache = new WorldChunkCache(1337);
    cache.setFloorNumber(1);
    const guildInterior = cache.tileAt(-2, -40);
    const civicPlaza = cache.tileAt(-2, -37);
    expect(guildInterior.elevation).toBe(4);
    expect(civicPlaza.elevation).toBe(2);
    expect(effectiveTerrainElevation(cache, -2, -40)).toBe(2);
    expect(effectiveTerrainElevation(cache, -2, -37)).toBe(2);
  });
});
