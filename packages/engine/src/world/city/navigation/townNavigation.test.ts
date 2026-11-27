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
});
