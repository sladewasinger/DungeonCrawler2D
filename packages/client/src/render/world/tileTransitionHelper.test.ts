/** Tests for material priority, rounded inside/outside corner transitions, and edging rules [REQ-P14-43]. */
import { GroundKind, type WorldChunkCache } from "@dc2d/engine";
import { describe, expect, it } from "vitest";
import { evaluateNeighborTransitions, getSurfacePalette } from "./tileTransitionHelper.js";

function mockCache(tiles: Readonly<Record<string, { ground: GroundKind; elevation: number; stairs?: boolean }>>): WorldChunkCache {
  return {
    tileAt: (wx: number, wy: number) => {
      const hit = tiles[`${wx},${wy}`];
      return { ground: hit?.ground ?? GroundKind.Grass, elevation: hit?.elevation ?? 1, stairs: hit?.stairs ?? false };
    },
  } as unknown as WorldChunkCache;
}

describe("Elevated Tile Transitions [REQ-P14-43]", () => {
  it("orders material priorities stone > gravel > grass/turf > dirt > water", () => {
    expect(getSurfacePalette(GroundKind.HighStreetCobble).priority).toBeGreaterThan(getSurfacePalette(GroundKind.GardenGravel).priority);
    expect(getSurfacePalette(GroundKind.GardenGravel).priority).toBeGreaterThan(getSurfacePalette(GroundKind.GardenLawn).priority);
    expect(getSurfacePalette(GroundKind.GardenLawn).priority).toBeGreaterThan(getSurfacePalette(GroundKind.PackedDirt).priority);
    expect(getSurfacePalette(GroundKind.PackedDirt).priority).toBeGreaterThan(getSurfacePalette(GroundKind.DeepWater).priority);
  });

  it("detects convex outer corners when high-priority paving juts into lower grass/dirt", () => {
    const cache = mockCache({
      "0,-1": { ground: GroundKind.GardenLawn, elevation: 2 },
      "-1,0": { ground: GroundKind.GardenLawn, elevation: 2 },
      "1,0": { ground: GroundKind.HighStreetCobble, elevation: 2 },
      "0,1": { ground: GroundKind.HighStreetCobble, elevation: 2 },
    });
    const res = evaluateNeighborTransitions({ cache, wx: 0, wy: 0, ground: GroundKind.HighStreetCobble, elev: 2 });
    expect(res.edgeN).toBe(true);
    expect(res.edgeW).toBe(true);
    expect(res.outerNW).toBe(true);
    expect(res.outerNE).toBe(false);
    expect(res.innerNW).toBeNull();
  });

  it("detects concave inner corner fillets when grass/dirt sits inside an L-bend of cobble", () => {
    const cache = mockCache({
      "0,-1": { ground: GroundKind.HighStreetCobble, elevation: 2 },
      "-1,0": { ground: GroundKind.HighStreetCobble, elevation: 2 },
      "1,0": { ground: GroundKind.GardenLawn, elevation: 2 },
      "0,1": { ground: GroundKind.GardenLawn, elevation: 2 },
    });
    const res = evaluateNeighborTransitions({ cache, wx: 0, wy: 0, ground: GroundKind.GardenLawn, elev: 2 });
    expect(res.edgeN).toBe(false);
    expect(res.outerNW).toBe(false);
    expect(res.innerNW).toBe(GroundKind.HighStreetCobble);
    expect(res.innerSE).toBeNull();
  });

  it("ignores neighbors on different elevations, stair tiles, and building roofs", () => {
    const cache = mockCache({
      "0,-1": { ground: GroundKind.HighStreetCobble, elevation: 1 },
      "-1,0": { ground: GroundKind.BuildingRoof, elevation: 2 },
      "1,0": { ground: GroundKind.HighStreetCobble, elevation: 2, stairs: true },
    });
    const res = evaluateNeighborTransitions({ cache, wx: 0, wy: 0, ground: GroundKind.GardenLawn, elev: 2 });
    expect(res.innerNW).toBeNull();
    expect(res.edgeN).toBe(false);
  });
});
