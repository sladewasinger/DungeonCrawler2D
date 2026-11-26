/** Unit tests for all 6 Havenhold Pocket Interior layouts and dynamic cottage decor. */
import { INTERIOR_IDS, PropKind } from "@dc2d/contracts";
import { describe, expect, it } from "vitest";
import { WorldChunkCache } from "../collision.js";
import { generateInteriorChunk, getInteriorSpec } from "./interiorLayouts.js";

describe("Havenhold Pocket Interiors", () => {
  it("[REQ-P9-23] generates enclosed walkable layouts with exit InteriorDoors for all 6 interiors", () => {
    for (const id of INTERIOR_IDS) {
      const spec = getInteriorSpec(id);
      const chunk = generateInteriorChunk({ interiorId: id, cx: 0, cy: 0 });
      expect(chunk.props.some((p) => p.kind === PropKind.BuildingWall)).toBe(true);
      const exitDoor = chunk.props.find((p) => p.kind === PropKind.InteriorDoor);
      expect(exitDoor).toBeDefined();
      expect(exitDoor?.x).toBe(spec.exitX);
      expect(exitDoor?.y).toBe(spec.exitY);
      const cache = new WorldChunkCache(1337, { zoneId: id });
      const spawnTile = cache.tileAt(Math.floor(spec.spawnX), Math.floor(spec.spawnY));
      expect(spawnTile.elevation).toBe(0);
    }
  });

  it("injects placed player cottage furniture into interior:player-cottage chunks", () => {
    const cache = new WorldChunkCache(1337, {
      zoneId: "interior:player-cottage",
      interiorFurniture: [{ instanceId: "f1", decorId: "furn-bed", propKind: PropKind.Bed, x: 5.5, y: 5.5 }],
    });
    expect(cache.propsNear(5.5, 5.5).some((p) => p.kind === PropKind.Bed)).toBe(true);
  });
});
