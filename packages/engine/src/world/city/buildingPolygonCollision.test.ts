/** Polygon collision & smooth diagonal wall sliding tests for Havenhold chamfered buildings. */
import { HAVENHOLD_LAYOUT } from "@dc2d/content";
import { describe, expect, it } from "vitest";
import { WorldChunkCache, resolveMovement } from "../collision.js";
import { getHavenholdElevationAt } from "./cityLayout.js";
import { maxBuildingPolygonOverlap } from "./buildingPolygonCollision.js";

describe("Havenhold Diagonal Building Polygon Collision", () => {
  it("blocks penetration through diagonal chamfer edges and slides cleanly along rivet-house", () => {
    const rivet = HAVENHOLD_LAYOUT.buildings.find((b) => b.id === "rivet-house");
    expect(rivet).toBeDefined();
    const cache = new WorldChunkCache(1337, { zoneId: "overworld", floorNumber: 1 });
    // Stand just outside the SE chamfer edge (x = -33.2, y = -3.8 for rivet-house chamfer)
    const startX = -32.8;
    const startY = -3.4;
    const elev = getHavenholdElevationAt(startX, startY);
    const pushed = resolveMovement({
      cache, x: startX, y: startY, dx: -1.5, dy: -1.5, radius: 0.28, elevation: elev,
    });
    expect(maxBuildingPolygonOverlap({ x: pushed.x, y: pushed.y }, { zoneId: "overworld", radius: 0.28, segX: 0, segY: 0 })).toBeLessThanOrEqual(0.02);

    // Pushing toward the chamfer while biased south/west should slide along the 45-degree diagonal instead of sticking
    const slid = resolveMovement({
      cache, x: pushed.x, y: pushed.y, dx: -0.9, dy: 0.2, radius: 0.28, elevation: elev,
    });
    expect(Math.hypot(slid.x - pushed.x, slid.y - pushed.y)).toBeGreaterThan(0.15);
    expect(maxBuildingPolygonOverlap({ x: slid.x, y: slid.y }, { zoneId: "overworld", radius: 0.28, segX: 0, segY: 0 })).toBeLessThanOrEqual(0.02);
  });
});
