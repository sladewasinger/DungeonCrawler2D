/** Unit checks for sparring dummy 0-damage practice behavior [REQ-P14-62]. */
import { describe, expect, it } from "vitest";
import { WorldSim } from "./worldSim.js";

function findDummy(sim: WorldSim) {
  return sim.combatSnapshots().entities.find((e) => e.id === "dummy-spar")!;
}

describe("Sparring Dummy Practice [REQ-P14-62]", () => {
  it("deals 0 HP damage to the player on both unblocked and blocked sparring counter-hits", () => {
    const sim = new WorldSim(1337);
    const id = sim.addPlayer("Sparrer");
    const spar = findDummy(sim);
    const p = sim.getPlayer(id)!;
    p.x = spar.x - 1.2;
    p.y = spar.y;
    const startHp = p.combat.hp;
    let seq = 1;
    // Hit sparring dummy to trigger counter-attack, then stand close across telegraph + strike
    sim.queueInput(id, { seq: seq++, moveX: 0, moveY: 0, aimX: 1, aimY: 0, attack: true });
    for (let i = 0; i < 65; i++) {
      sim.queueInput(id, { seq: seq++, moveX: 0, moveY: 0, aimX: 1, aimY: 0 });
      sim.step();
    }
    expect(sim.getPlayer(id)!.combat.hp).toBe(startHp);

    sim.queueInput(id, { seq, moveX: 0, moveY: 0, aimX: 1, aimY: 0, block: true });
    for (let i = 0; i < 60; i++) sim.step();
    expect(sim.getPlayer(id)!.combat.hp).toBe(startHp);
  });
});
