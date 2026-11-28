/** Unit checks for Havenhold town navigation A* paths across stairs/bridges & NPC local avoidance [REQ-P14-27]. */
import { cityAnchor, getHavenholdRaster } from "@dc2d/content";
import { describe, expect, it } from "vitest";
import { createSimulatedCityNpcMap, stepSimulatedCityNpcs } from "./npcRouteSim.js";
import { computeNpcAvoidanceOffset, findTownNavPath, isTownNavWalkable } from "./townNavigation.js";

describe("Havenhold Town Navigation [REQ-P14-27]", () => {
  it("routes cleanly across elevations/bridges without touching buildings or water", () => {
    const [sx, sy] = cityAnchor("spawn");
    const [tx, ty] = cityAnchor("view.canalTerrace");
    const path = findTownNavPath({ x: sx, y: sy }, { x: tx, y: ty }, 6000);
    expect(path.length).toBeGreaterThan(10);
    const r = getHavenholdRaster();
    for (const step of path) {
      expect(isTownNavWalkable(r, step.x, step.y)).toBe(true);
    }
  });

  it("keeps all 30 simulated overworld NPCs strictly on walkable tiles with zero building clipping", () => {
    const npcs = createSimulatedCityNpcMap();
    const r = getHavenholdRaster();
    for (let tick = 0; tick < 120; tick++) {
      stepSimulatedCityNpcs(npcs, 0.25, 0.5);
      for (const npc of npcs.values()) {
        if (npc.zoneId !== "overworld") continue;
        expect(isTownNavWalkable(r, npc.x, npc.y), `${npc.def.id} clipped at (${npc.x}, ${npc.y})`).toBe(true);
      }
    }
  });

  it("computes local steering offset when two NPCs cross paths", () => {
    const push = computeNpcAvoidanceOffset(
      { id: "a", x: 1.0, y: 1.0 },
      [{ id: "b", x: 1.25, y: 1.0 }],
    );
    expect(push.x).toBeLessThan(0);
    expect(Math.abs(push.y)).toBeLessThan(1e-6);
  });

function traceNightBramwell(npcs: ReturnType<typeof createSimulatedCityNpcMap>) {
  const bram = npcs.get("smith-bramwell");
  if (!bram) throw new Error("Missing smith-bramwell");
  let sawOverworldWalk = false;
  let maxStep = 0;
  let prevZone = bram.zoneId;
  let prevX = bram.x;
  let prevY = bram.y;
  for (let t = 0; t < 320; t++) {
    stepSimulatedCityNpcs(npcs, 0.25, 0.86);
    if (bram.zoneId === "overworld") sawOverworldWalk = true;
    if (bram.zoneId === prevZone) maxStep = Math.max(maxStep, Math.hypot(bram.x - prevX, bram.y - prevY));
    prevZone = bram.zoneId; prevX = bram.x; prevY = bram.y;
  }
  return { bram, sawOverworldWalk, maxStep };
}

function assertMinNpcPairwiseSpacing(npcs: ReturnType<typeof createSimulatedCityNpcMap>, minGap: number): void {
  const list = [...npcs.values()];
  for (let i = 0; i < list.length; i++) {
    const a = list[i]; if (!a) continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (b && a.zoneId === b.zoneId) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(minGap);
    }
  }
}

  it("[REQ-P14-57] walks NPCs through pocket doors instead of teleporting and keeps >= 0.85 pairwise separation", () => {
    const npcs = createSimulatedCityNpcMap();
    const bramInit = npcs.get("smith-bramwell");
    expect(bramInit?.zoneId).toBe("interior:blacksmith");
    const traced = traceNightBramwell(npcs);
    expect(traced.sawOverworldWalk).toBe(true);
    expect(traced.bram.zoneId).toBe("interior:tavern");
    expect(traced.maxStep).toBeLessThan(2.0);
    assertMinNpcPairwiseSpacing(npcs, 0.85);
  });

  it("clears head-on NPC street bottlenecks via steering and stuck pass-through without deadlocks", () => {
    const npcs = createSimulatedCityNpcMap();
    const list = [...npcs.values()].slice(0, 6);
    const eastbound = list.slice(0, 3);
    const westbound = list.slice(3, 6);
    eastbound.forEach((n, idx) => {
      (n as { def: typeof n.def }).def = { ...n.def, dayRoute: [{ zoneId: "overworld", x: 3, y: -24.5 }] };
      n.routeKey = "day"; n.wpIdx = 0; n.zoneId = "overworld";
      n.x = -5 + idx * 0.4; n.y = -24.5;
      n.navPath = [{ x: 3, y: -24.5 }]; n.navIdx = 0; n.dwellTimer = 0;
      n.zoneHoldTimer = 0; n.focusLockCount = 0;
    });
    westbound.forEach((n, idx) => {
      (n as { def: typeof n.def }).def = { ...n.def, dayRoute: [{ zoneId: "overworld", x: -6, y: -24.5 }] };
      n.routeKey = "day"; n.wpIdx = 0; n.zoneId = "overworld";
      n.x = 2 - idx * 0.4; n.y = -24.5;
      n.navPath = [{ x: -6, y: -24.5 }]; n.navIdx = 0; n.dwellTimer = 0;
      n.zoneHoldTimer = 0; n.focusLockCount = 0;
    });
    for (let t = 0; t < 80; t++) stepSimulatedCityNpcs(npcs, 0.1, 0.5);
    for (const n of eastbound) expect(n.x).toBeGreaterThan(-1);
    for (const n of westbound) expect(n.x).toBeLessThan(0);
  });
});
