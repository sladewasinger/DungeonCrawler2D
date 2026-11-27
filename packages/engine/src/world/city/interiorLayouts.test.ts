/** Unit tests for all 6 Havenhold Pocket Interior layouts, north-wall bounds, and floor-only physics props. */
import { GroundKind, INTERIOR_IDS, PropKind } from "@dc2d/contracts";
import { describe, expect, it } from "vitest";
import { WorldChunkCache, resolveMovement } from "../collision.js";
import {
  INTERIOR_NORTH_WALL_TILES, INTERIOR_SOUTH_WALL_TILES, INTERIOR_WALL_SIDE_TILES,
  generateInteriorChunk, getInteriorSpec,
} from "./interiorLayouts.js";

describe("Havenhold Pocket Interiors", () => {
  it("[REQ-P9-23][REQ-P14-17] generates enclosed walkable layouts with InteriorVoid perimeter and exit InteriorDoors for all 6 interiors", () => {
    for (const id of INTERIOR_IDS) {
      const spec = getInteriorSpec(id);
      const chunk = generateInteriorChunk({ interiorId: id, cx: 0, cy: 0 });
      expect(chunk.props.some((p) => p.kind === PropKind.BuildingWall)).toBe(false);
      const exitDoor = chunk.props.find((p) => p.kind === PropKind.InteriorDoor);
      expect(exitDoor?.x).toBe(spec.exitX);
      expect(exitDoor?.y).toBe(spec.exitY);
      expect(spec.exitY).toBe(spec.height - 0.5);

      const cache = new WorldChunkCache(1337, { zoneId: id });
      expect(cache.tileAt(0, 0).ground).toBe(GroundKind.InteriorVoid);
      expect(cache.tileAt(Math.floor(spec.exitX), spec.height - 1).ground).toBe(spec.floorGround);
      expect(cache.tileAt(1, spec.height - 1).ground).toBe(GroundKind.InteriorVoid);
      expect(cache.tileAt(Math.floor(spec.spawnX), Math.floor(spec.spawnY)).elevation).toBe(0);

      // Moving south past the exit doorway clamps inside room
      const movedPastDoor = resolveMovement({
        cache, x: spec.exitX, y: spec.height - 0.9, dx: 0, dy: 5, radius: 0.22, elevation: 0,
      });
      expect(movedPastDoor.y).toBeLessThan(spec.height - 0.5);

      // Walking north toward the north wall stops cleanly below baseboard (y >= 3.0 + radius)
      const walkedNorth = resolveMovement({
        cache, x: spec.spawnX, y: 4.5, dx: 0, dy: -5, radius: 0.22, elevation: 0,
      });
      expect(walkedNorth.y).toBeGreaterThanOrEqual(INTERIOR_NORTH_WALL_TILES + 0.22 - 1e-4);

      // Every floor prop sits strictly on walkable floor (never floating on walls/void)
      for (const prop of spec.props) {
        expect(prop.x).toBeGreaterThanOrEqual(INTERIOR_WALL_SIDE_TILES + 0.5);
        expect(prop.x).toBeLessThanOrEqual(spec.width - INTERIOR_WALL_SIDE_TILES - 0.5);
        expect(prop.y).toBeGreaterThanOrEqual(INTERIOR_NORTH_WALL_TILES + 0.45);
        expect(prop.y).toBeLessThanOrEqual(spec.height - INTERIOR_SOUTH_WALL_TILES - 0.45);
      }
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
