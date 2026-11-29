/** Edge contract & Floor-1-only town scope tests [REQ-P14-38]. */
import { cityAnchor } from "@dc2d/content";
import { GroundKind } from "@dc2d/contracts";
import { describe, expect, it } from "vitest";
import { sampleWorldTile } from "../../biomeSampler.js";
import { generateFloorChunk } from "../../chunkGenerator.js";
import { worldToChunkCoord } from "../../types.js";
import { classifyTownEdgeTile } from "./townEdgeContracts.js";

describe("Havenhold Floor 1 scope & edge contracts", () => {
  it("[REQ-P14-38] stamps Havenhold only on Floor 1 and leaves deeper floors as wilderness", () => {
    const [sx, sy] = cityAnchor("spawn");
    const cx = worldToChunkCoord(Math.floor(sx));
    const cy = worldToChunkCoord(Math.floor(sy));
    const f1 = generateFloorChunk({ worldSeed: 1337, cx, cy, floorNumber: 1 });
    const f2 = generateFloorChunk({ worldSeed: 1337, cx, cy, floorNumber: 2 });
    expect(Array.from(f1.ground)).not.toEqual(Array.from(f2.ground));
    const f2Grounds = new Set(f2.ground);
    expect(f2Grounds.has(GroundKind.BuildingRoof)).toBe(false);
    expect(f2Grounds.has(GroundKind.TownWall)).toBe(false);
    expect(f2Grounds.has(GroundKind.PlazaFlagstone)).toBe(false);
    expect(f2Grounds.has(GroundKind.HighStreetCobble)).toBe(false);
  });

  it("[REQ-P14-38] leaves all four exterior edges open to natural procedural wilderness without legacy road/river squares", () => {
    const exits: readonly [number, number][] = [
      [cityAnchor("gateGarrison")[0], -68],
      [-68, cityAnchor("gateMill")[1]],
      [cityAnchor("gateBridge")[0], 68],
      [58, -66],
      [-66, 45],
    ];
    for (const [wx, wy] of exits) {
      expect(classifyTownEdgeTile(wx, wy)).toBeNull();
      const tile = sampleWorldTile(1337, Math.floor(wx), Math.floor(wy));
      expect(tile.elevation).toBe(0);
    }
  });
});
