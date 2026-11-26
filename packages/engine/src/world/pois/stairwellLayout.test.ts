/** Unit tests for Floor Stairwell Boss Arena generation & unlock deltas [REQ-P10-09]. */
import { PropKind } from "@dc2d/contracts";
import { describe, expect, it } from "vitest";
import { worldToChunkCoord } from "../types.js";
import { WorldChunkCache } from "../collision.js";
import {
  STAIRWELL_MAX_RADIUS, STAIRWELL_MIN_RADIUS, computeFloorStairwellPos,
} from "./stairwellLayout.js";

describe("Floor Stairwell Boss Arena [REQ-P10-09]", () => {
  it("places a deterministic stairwell arena strictly outside Havenhold at r=160..200 and toggles sealed/open", () => {
    const pos = computeFloorStairwellPos(1337, 1);
    const dist = Math.hypot(pos.x, pos.y);
    expect(dist).toBeGreaterThanOrEqual(STAIRWELL_MIN_RADIUS - 1.5);
    expect(dist).toBeLessThanOrEqual(STAIRWELL_MAX_RADIUS + 1.5);

    const cache = new WorldChunkCache(1337, { floorNumber: 1 });
    const cx = worldToChunkCoord(Math.floor(pos.x));
    const cy = worldToChunkCoord(Math.floor(pos.y));
    const lockedChunk = cache.getChunk(cx, cy);
    const portalLocked = lockedChunk.props.find((p) => p.kind === PropKind.StairwellSealed);
    const pedestals = lockedChunk.props.filter((p) => p.kind === PropKind.SealPedestal);
    expect(portalLocked).toBeDefined();
    expect(portalLocked?.blocksMovement).toBe(true);
    expect(pedestals.length).toBeGreaterThan(0);

    cache.setStairwellUnlocked(true, pos);
    const openChunk = cache.getChunk(cx, cy);
    const portalOpen = openChunk.props.find((p) => p.kind === PropKind.StairwellOpen);
    expect(portalOpen).toBeDefined();
    expect(portalOpen?.blocksMovement).toBe(false);
  });
});
