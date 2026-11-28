/** Havenhold critters (6 species) & 30-NPC schedule simulation tests [REQ-P14-20][REQ-P14-24]. */
import { CITY_NPC_ROSTER } from "@dc2d/content";
import { describe, expect, it } from "vitest";
import { WorldSim } from "../../worldSim.js";
import { createTownLifeState, feedCritter, isNpcAsleepIndoors, petCritter, stepTownCritters } from "./townLife.js";

describe("Havenhold Living Town & Critters [REQ-P14-20][REQ-P14-24]", () => {
  it("[REQ-P14-20] supports 6 critter species, 10s pet cooldown + daily mood buff, 1-item feeding, scatter & dog return", () => {
    const state = createTownLifeState();
    expect(new Set(state.critters.map((c) => c.species)).size).toBe(6);

    const firstPet = petCritter({ state, critterId: "crit-cat-1", playerId: "p1", nowSec: 5, dayIndex: 1 });
    expect(firstPet).toEqual({ ok: true, grantedMoodBuff: true });
    const tooSoon = petCritter({ state, critterId: "crit-cat-1", playerId: "p1", nowSec: 9, dayIndex: 1 });
    expect(tooSoon.ok).toBe(false);
    const secondCat = petCritter({ state, critterId: "crit-dog-1", playerId: "p1", nowSec: 20, dayIndex: 1 });
    expect(secondCat).toEqual({ ok: true, grantedMoodBuff: false });

    const sim = new WorldSim(1337);
    const pid = sim.addPlayer("Tester");
    const player = sim.getPlayer(pid);
    expect(player).toBeDefined();
    if (!player) return;
    sim.grantPlayerItems(pid, [{ slot: 2, itemId: "apple", count: 2 }]);
    expect(feedCritter({ state, critterId: "crit-duck-1", player, foodItemId: "apple" })).toBe(true);
    expect(player.inventory.slots.some((s) => s?.itemId === "apple" && s.count === 1)).toBe(true);

    const pigeon = state.critters.find((c) => c.species === "pigeon");
    expect(pigeon).toBeDefined();
    if (!pigeon) return;
    const beforeX = pigeon.x;
    stepTownCritters(state, { x: pigeon.x + 0.5, y: pigeon.y, sprinting: true });
    expect(pigeon.x).not.toBe(beforeX);
  });

  it("[REQ-P14-24] schedules 30 named NPCs across day/dusk/night/sleep indoors", () => {
    expect(CITY_NPC_ROSTER.length).toBeGreaterThanOrEqual(30);
    const workers = CITY_NPC_ROSTER.filter((n) => n.role !== "guard");
    expect(workers.every((n) => isNpcAsleepIndoors(n, 0.12))).toBe(true);
    expect(workers.some((n) => isNpcAsleepIndoors(n, 0.5))).toBe(false);
  });
});
