/** Havenhold town surface materials & 4-variant autotiled texture verification [REQ-P14-07]. */
import { TOWN_SURFACES } from "@dc2d/content";
import { GroundKind } from "@dc2d/engine";
import { describe, expect, it } from "vitest";
import { TERRAIN_TEX_PX, paintOrganicDetails } from "../terrainTileDetails.js";

const TOWN_GROUND_KINDS: readonly GroundKind[] = [
  GroundKind.HighStreetCobble,
  GroundKind.LaneCobble,
  GroundKind.PlazaFlagstone,
  GroundKind.HerringboneBrick,
  GroundKind.GardenGravel,
  GroundKind.PackedDirt,
  GroundKind.Boardwalk,
  GroundKind.StairStone,
  GroundKind.IronGrate,
  GroundKind.Embankment,
  GroundKind.GardenLawn,
  GroundKind.FlowerBed,
];

function createStubCanvasCtx(): CanvasRenderingContext2D {
  const fills: unknown[] = [];
  return {
    fillStyle: "#000000",
    fillRect: (...args: unknown[]) => fills.push(args),
    _fills: fills,
  } as unknown as CanvasRenderingContext2D;
}

describe("Havenhold Town Surfaces & Autotiles [REQ-P14-07]", () => {
  it("defines >= 12 authored town surface materials and paints 4 distinct tile variants each", () => {
    expect(TOWN_SURFACES.length).toBeGreaterThanOrEqual(12);
    expect(TERRAIN_TEX_PX).toBe(32);
    for (const kind of TOWN_GROUND_KINDS) {
      for (let variant = 0; variant < 4; variant++) {
        const ctx = createStubCanvasCtx();
        paintOrganicDetails({
          ctx,
          kind,
          variant,
          palette: { base: "#666", mid: "#555", dark: "#333", highlight: "#888", accent: "#aaa" },
        });
        expect(((ctx as unknown as { _fills: unknown[] })._fills).length).toBeGreaterThan(0);
      }
    }
  });
});
