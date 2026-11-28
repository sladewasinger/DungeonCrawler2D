import { describe, expect, it } from "vitest";
import { COMBAT_TUNING } from "../combat/combatRules.js";
import { playerFootSegment } from "../combat/hitboxes/combatShapes.js";
import { WorldChunkCache, resolveMovement } from "./collision.js";
import { GroundKind } from "./types.js";

function makeWallAndAlleyCache(): WorldChunkCache {
  return new (class extends WorldChunkCache {
    override tileAt(wx: number, wy: number) {
      const tx = Math.floor(wx); const ty = Math.floor(wy);
      const blocked = tx >= 6 || (tx <= 3 && ty >= 12);
      return { ground: blocked ? GroundKind.BuildingRoof : GroundKind.LaneCobble, elevation: blocked ? 3 : 1, stairs: false };
    }
    override propsNear() { return []; }
    override poisNear() { return []; }
  })(1337);
}

function makeAlleyMouthCache(): WorldChunkCache {
  return new (class extends WorldChunkCache {
    override tileAt(wx: number, wy: number) {
      const tx = Math.floor(wx); const ty = Math.floor(wy);
      const wall = ty < 10 && (tx < 10 || tx >= 12);
      return { ground: wall ? GroundKind.BuildingRoof : GroundKind.LaneCobble, elevation: wall ? 3 : 1, stairs: false };
    }
    override propsNear() { return []; }
    override poisNear() { return []; }
  })(1337);
}

function makeTwoTileAlleyCache(): WorldChunkCache {
  return new (class extends WorldChunkCache {
    override tileAt(wx: number, _wy: number) {
      const tx = Math.floor(wx);
      const wall = tx < 20 || tx >= 22;
      return { ground: wall ? GroundKind.BuildingRoof : GroundKind.LaneCobble, elevation: wall ? 3 : 1, stairs: false };
    }
    override propsNear() { return []; }
    override poisNear() { return []; }
  })(1337);
}

describe("tileWallSlide & alleyway traversal", () => {
  it("nudges cleanly off building walls on 90-degree stance turns without freezing", () => {
    const eastSeg = playerFootSegment({ facingX: 1, facingY: 0 });
    const southSeg = playerFootSegment({ facingX: 0, facingY: 1 });
    const northSeg = playerFootSegment({ facingX: 0, facingY: -1 });
    const r = COMBAT_TUNING.movement.collisionRadiusTiles;
    const wallCache = makeWallAndAlleyCache();

    let p = { x: 5.7, y: 5.5 };
    for (let i = 0; i < 6; i++) {
      const res = resolveMovement({ cache: wallCache, x: p.x, y: p.y, dx: 0.15, dy: 0, radius: r, footSegX: eastSeg.segX, footSegY: eastSeg.segY, elevation: 1 });
      p = { x: res.x, y: res.y };
    }
    const afterSouthTurn = resolveMovement({ cache: wallCache, x: p.x, y: p.y, dx: 0, dy: 0.4, radius: r, footSegX: southSeg.segX, footSegY: southSeg.segY, elevation: 1 });
    expect(afterSouthTurn.y).toBeGreaterThan(p.y + 0.35);

    let q = { x: 2.0, y: 11.7 };
    for (let i = 0; i < 6; i++) {
      const res = resolveMovement({ cache: wallCache, x: q.x, y: q.y, dx: 0, dy: 0.15, radius: r, footSegX: northSeg.segX, footSegY: northSeg.segY, elevation: 1 });
      q = { x: res.x, y: res.y };
    }
    const afterEastTurn = resolveMovement({ cache: wallCache, x: q.x, y: q.y, dx: 0.4, dy: 0, radius: r, footSegX: eastSeg.segX, footSegY: eastSeg.segY, elevation: 1 });
    expect(afterEastTurn.x).toBeGreaterThan(q.x + 0.35);
  });

  it("glides around convex alley mouth corners while still blocking flat walls", () => {
    const northSeg = playerFootSegment({ facingX: 0, facingY: -1 });
    const r = COMBAT_TUNING.movement.collisionRadiusTiles;
    const alleyCache = makeAlleyMouthCache();

    let cornerPos = { x: 9.9, y: 10.6 };
    for (let i = 0; i < 12; i++) {
      const res = resolveMovement({ cache: alleyCache, x: cornerPos.x, y: cornerPos.y, dx: 0, dy: -0.18, radius: r, footSegX: northSeg.segX, footSegY: northSeg.segY, elevation: 1 });
      cornerPos = { x: res.x, y: res.y };
    }
    expect(cornerPos.y).toBeLessThan(9.5);
    expect(cornerPos.x).toBeGreaterThanOrEqual(10);

    const flatBlocked = resolveMovement({ cache: alleyCache, x: 5.5, y: 10.2, dx: 0, dy: -0.5, radius: r, footSegX: northSeg.segX, footSegY: northSeg.segY, elevation: 1 });
    expect(flatBlocked.y).toBeGreaterThanOrEqual(10.0);
  });

  it("lets players sprint smoothly through narrow Havenhold 2-tile alleys while hugging walls and turning", () => {
    const cache = makeTwoTileAlleyCache();
    const r = COMBAT_TUNING.movement.collisionRadiusTiles;
    const southSeg = playerFootSegment({ facingX: 0, facingY: 1 });
    const eastSeg = playerFootSegment({ facingX: 1, facingY: 0 });
    const elev = cache.tileAt(21, -20).elevation;
    let x = 21.15;
    let y = -19.5;
    for (let i = 0; i < 24; i++) {
      const seg = i % 3 === 0 ? eastSeg : southSeg;
      const res = resolveMovement({ cache, x, y, dx: i < 4 ? -0.08 : 0, dy: 0.25, radius: r, footSegX: seg.segX, footSegY: seg.segY, elevation: elev });
      x = res.x;
      y = res.y;
    }
    expect(y).toBeGreaterThan(-14.5);
  });
});
