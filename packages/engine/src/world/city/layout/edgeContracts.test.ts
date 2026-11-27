/** Edge contract & Floor-1-only town scope tests [REQ-P14-38]. */
import { HAVENHOLD_LAYOUT, cityAnchor } from "@dc2d/content";
import { GroundKind } from "@dc2d/contracts";
import { describe, expect, it } from "vitest";
import { sampleWorldTile } from "../../biomeSampler.js";
import { generateFloorChunk } from "../../chunkGenerator.js";
import { worldTileIndex } from "../../types.js";
import { classifyTownEdgeTile } from "./townEdgeContracts.js";

describe("Havenhold Floor 1 scope & edge contracts", () => {
  it("[REQ-P14-38] stamps Havenhold only on Floor 1 and leaves deeper floors as wilderness", () => {
    const f1 = generateFloorChunk({ worldSeed: 1337, cx: 0, cy: 0, floorNumber: 1 });
    const f2 = generateFloorChunk({ worldSeed: 1337, cx: 0, cy: 0, floorNumber: 2 });
    const [sx, sy] = cityAnchor("spawn");
    const idx = worldTileIndex(Math.floor(sx), Math.floor(sy));
    expect(f1.ground[idx]).toBe(GroundKind.HighStreetCobble);
    expect(f2.ground[idx]).not.toBe(GroundKind.HighStreetCobble);
    expect(f2.ground[idx]).not.toBe(GroundKind.PlazaFlagstone);
    expect(f2.ground[idx]).not.toBe(GroundKind.BuildingRoof);
  });

  it("[REQ-P14-38] continues the river and all 3 gate roads cleanly outside the 128x128 town box", () => {
    const exits: readonly [number, number][] = [
      [cityAnchor("gateGarrison")[0], -68],
      [-68, cityAnchor("gateMill")[1]],
      [cityAnchor("gateBridge")[0], 68],
    ];
    for (const [wx, wy] of exits) {
      expect(classifyTownEdgeTile(wx, wy)).toBe("road");
      const tile = sampleWorldTile(1337, Math.floor(wx), Math.floor(wy));
      expect(tile.ground).toBe(GroundKind.DirtPath);
      expect(tile.elevation).toBe(0);
    }
    const river = HAVENHOLD_LAYOUT.water.find((w) => w.kind === "river")?.points ?? [];
    const endPt = river.at(-1);
    expect(endPt).toBeDefined();
    if (!endPt) return;
    expect(classifyTownEdgeTile(Math.floor(endPt[0]), Math.floor(endPt[1]))).toBe("river");
    expect(sampleWorldTile(1337, Math.floor(endPt[0]), Math.floor(endPt[1])).ground).toBe(GroundKind.DeepWater);
  });
});
