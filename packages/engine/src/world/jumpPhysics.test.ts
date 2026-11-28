import { describe, expect, it } from "vitest";
import { WorldChunkCache } from "./collision.js";
import { resolveMovement } from "./movementSolver.js";
import { GroundKind } from "./types.js";
import { SWIM_JUMP_STAMINA_COST, canSwimJumpNow, stepJumpArc } from "./jumpPhysics.js";

describe("stepJumpArc", () => {
  it("stays grounded when idle and launches cleanly into rise, peak, fall, and landing", () => {
    const idle = stepJumpArc({ jumpZ: 0, jumpVz: 0 }, false, 0.05);
    expect(idle).toEqual({ jumpZ: 0, jumpVz: 0 });

    let state = stepJumpArc(idle, true, 0.05);
    expect(state.jumpZ).toBeGreaterThan(0);
    expect(state.jumpVz).toBeGreaterThan(0);

    let peakZ = state.jumpZ;
    let sawFall = false;
    for (let i = 0; i < 20; i++) {
      state = stepJumpArc(state, false, 0.05);
      peakZ = Math.max(peakZ, state.jumpZ);
      if (state.jumpVz < 0 && state.jumpZ > 0) sawFall = true;
    }

    expect(peakZ).toBeGreaterThan(0.4);
    expect(sawFall).toBe(true);
    expect(state).toEqual({ jumpZ: 0, jumpVz: 0 });
  });

  it("[REQ-P14-57] requires stamina >= 28 to initiate a swimming jump and climbs a 1-tile moat ledge", () => {
    expect(canSwimJumpNow({ inDeepWater: true, jumpZ: 0, jumpVz: 0, stamina: 15 })).toBe(false);
    expect(canSwimJumpNow({ inDeepWater: true, jumpZ: 0, jumpVz: 0, stamina: SWIM_JUMP_STAMINA_COST })).toBe(true);

    const moatCache = new (class extends WorldChunkCache {
      override tileAt(wx: number, _wy: number) {
        if (Math.floor(wx) >= 6) return { ground: GroundKind.Embankment, elevation: 1, stairs: false };
        return { ground: GroundKind.DeepWater, elevation: 0, stairs: false };
      }
    })(1337);
    let arc = stepJumpArc({ jumpZ: 0, jumpVz: 0 }, true, 0.05);
    for (let i = 0; i < 4; i++) arc = stepJumpArc(arc, false, 0.05);
    expect(arc.jumpZ).toBeGreaterThanOrEqual(0.45);
    const climbed = resolveMovement({
      cache: moatCache, x: 5.8, y: 0.5, dx: 0.45, dy: 0, radius: 0.25, elevation: 0, airborne: true, jumpZ: arc.jumpZ,
    });
    expect(climbed.x).toBeGreaterThan(6);
    expect(climbed.elevation).toBe(1);
  });
});
