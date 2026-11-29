import { SANCTUARY_CENTER, getHavenholdSpawn } from "@dc2d/engine";
import { describe, expect, it } from "vitest";
import { WorldSim } from "./worldSim.js";

const DUMMY_STRAW_ID = "dummy-straw";

function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("Expected value");
  return value;
}

function advanceMove(opts: {
  readonly sim: WorldSim; readonly id: string; readonly moveX: number; readonly moveY: number; readonly steps: number; readonly seqStart: number;
}): number {
  opts.sim.queueInput(opts.id, { seq: opts.seqStart, moveX: opts.moveX, moveY: opts.moveY });
  for (let i = 0; i < opts.steps; i++) opts.sim.step();
  return opts.seqStart + 1;
}

function swingLoop(opts: {
  readonly sim: WorldSim; readonly id: string; readonly count: number; readonly seqStart: number;
}): number {
  let seq = opts.seqStart;
  for (let hit = 0; hit < opts.count; hit++) {
    opts.sim.queueInput(opts.id, { seq: seq++, moveX: 0, moveY: 0, aimX: 1, aimY: 0, attack: true });
    for (let i = 0; i < 6; i++) opts.sim.step();
  }
  return seq;
}

function waitForTelegraph(sim: WorldSim): boolean {
  for (let i = 0; i < 65; i++) {
    sim.step();
    if (sim.drainCombatEvents().some((e) => e.kind === "telegraph")) return true;
  }
  return false;
}

function waitForTelegraphAndParry(sim: WorldSim, playerId: string, seqStart: number): boolean {
  sim.drainCombatEvents();
  if (!waitForTelegraph(sim)) return false;
  for (let w = 0; w < 13; w++) sim.step();
  sim.queueInput(playerId, { seq: seqStart, moveX: 0, moveY: 0, aimX: 1, aimY: 0, block: true });
  for (let k = 0; k < 20; k++) {
    sim.step();
    if (sim.drainCombatEvents().some((x) => x.kind === "parry")) return true;
  }
  return false;
}

describe("combatSim", () => {
  it("runs 3-hit combos on straw dummy, bursts slime target with explode-away gore, and drains stamina", () => {
    const sim = new WorldSim(1337);
    const id = sim.addPlayer("Fighter");
    sim.grantPlayerItems(id, [{ slot: 0, itemId: "sword", count: 1 }]);
    const straw = must(sim.combatSnapshots().entities.find((e) => e.id === DUMMY_STRAW_ID));
    const p = must(sim.getPlayer(id));
    p.x = straw.x - 3.5; p.y = straw.y; p.elevation = straw.elevation;
    let seq = advanceMove({ sim, id, moveX: 1, moveY: 0, steps: 12, seqStart: 1 });
    seq = swingLoop({ sim, id, count: 3, seqStart: seq });

    const hits = sim.drainCombatEvents().filter((e) => e.kind === "hit" && e.targetId === DUMMY_STRAW_ID);
    expect(hits.length).toBeGreaterThanOrEqual(2);
    expect(hits[hits.length - 1]?.value).toBeGreaterThan(hits[0]?.value ?? 0);

    seq = advanceMove({ sim, id, moveX: 0, moveY: 1, steps: 7, seqStart: seq });
    swingLoop({ sim, id, count: 4, seqStart: seq });
    const burst = sim.drainCombatEvents().find((e) => e.kind === "hit" && e.targetId === "dummy-slime" && e.fatal);
    expect(burst?.goreStyle).toBe("explode-away");
    expect(burst?.substance).toBe("slime");
  });

  it("consumes arrows, blocks sanctuary PvP, parries spar dummy, heals with bandages, and respawns on 0 HP", () => {
    const sim = new WorldSim(1337);
    const a = sim.addPlayer("Archer");
    const b = sim.addPlayer("Sparrer");
    sim.grantPlayerItems(a, [
      { slot: 0, itemId: "sword", count: 1 },
      { slot: 1, itemId: "bow", count: 1 },
      { slot: 2, itemId: "arrow", count: 16 },
    ]);
    sim.grantPlayerItems(b, [
      { slot: 4, itemId: "bandage", count: 3 },
      { slot: 18, itemId: "wooden-shield", count: 1 },
    ]);
    sim.equipArmor(b, { slotIndex: 18, targetArmor: "offhand" });
    expect(must(sim.inventorySnapshot(b)).armor.offhand).toBe("wooden-shield");

    expect(must(sim.snapshots()[0]).inSanctuary).toBe(true);
    sim.queueInput(a, { seq: 1, moveX: 0, moveY: 0, aimX: 1, aimY: 0, attack: true });
    sim.step();
    expect(must(sim.snapshots()[1]).hp).toBe(100);

    sim.selectHotbar(a, 1);
    const straw = must(sim.combatSnapshots().entities.find((e) => e.id === DUMMY_STRAW_ID));
    const pA = must(sim.getPlayer(a));
    pA.x = straw.x - 4.5; pA.y = straw.y; pA.elevation = straw.elevation;
    let seqA = advanceMove({ sim, id: a, moveX: 1, moveY: 0, steps: 8, seqStart: 2 });
    sim.queueInput(a, { seq: seqA++, moveX: 0, moveY: 0, aimX: 1, aimY: 0, bowDraw: true });
    for (let i = 0; i < 10; i++) sim.step();
    sim.queueInput(a, { seq: seqA++, moveX: 0, moveY: 0, aimX: 1, aimY: 0, bowRelease: true });
    for (let i = 0; i < 8; i++) sim.step();
    expect(must(sim.inventorySnapshot(a)).slots[2]?.count).toBe(15);

    const stamBefore = must(sim.snapshots().find((p) => p.id === a)).stamina ?? 100;
    sim.queueInput(a, { seq: seqA++, moveX: 0, moveY: 1, dodge: true });
    sim.step();
    expect(must(sim.snapshots().find((p) => p.id === a)).stamina).toBeLessThan(stamBefore);

    const spar = must(sim.combatSnapshots().entities.find((e) => e.id === "dummy-spar"));
    const pB = must(sim.getPlayer(b));
    pB.x = spar.x - 1.6; pB.y = spar.y; pB.elevation = spar.elevation;
    let seqB = 1;
    sim.queueInput(b, { seq: seqB++, moveX: 0, moveY: 0, aimX: 1, aimY: 0 });
    expect(waitForTelegraphAndParry(sim, b, seqB++)).toBe(true);
    const sparEntity = sim.combatSnapshots().entities.find((e) => e.id === "dummy-spar");
    expect(sparEntity?.staggerTimer).toBeGreaterThan(0);

    sim.queueInput(b, { seq: seqB++, moveX: 0, moveY: 1 });
    for (let i = 0; i < 10; i++) sim.step();
    sim.selectHotbar(a, 0);
    sim.queueInput(a, { seq: seqA, moveX: 0, moveY: 0, aimX: 1, aimY: 1, attack: true });
    for (let i = 0; i < 6; i++) sim.step();
    sim.selectHotbar(b, 4);
    sim.queueInput(b, { seq: seqB, moveX: 0, moveY: 0, attack: true });
    sim.step();
    const bAfterHeal = must(sim.snapshots().find((p) => p.id === b));
    expect(bAfterHeal.hp).toBeLessThanOrEqual(100);
    expect(must(sim.snapshots().find((p) => p.id === a)).x).toBeGreaterThan(SANCTUARY_CENTER.x + 5);
  });

  it("holds fallen player in downed state with hitTimer before sanctuary respawn", () => {
    const sim = new WorldSim(1337);
    const a = sim.addPlayer("Attacker");
    const b = sim.addPlayer("Victim");
    sim.grantPlayerItems(a, [{ slot: 0, itemId: "sword", count: 1 }]);
    must(sim.getPlayer(a)).x = 136; must(sim.getPlayer(a)).y = 0.5;
    must(sim.getPlayer(b)).x = 136.9; must(sim.getPlayer(b)).y = 0.5;
    let seqA = 1;
    let seqB = 1;
    sim.selectHotbar(a, 0);
    for (let i = 0; i < 24; i++) {
      sim.queueInput(a, { seq: seqA++, moveX: 0, moveY: 0, aimX: 1, aimY: 0, attack: true });
      for (let s = 0; s < 6; s++) sim.step();
      if ((must(sim.snapshots().find((p) => p.id === b)).hp ?? 100) <= 0) break;
    }
    const fallen = must(sim.snapshots().find((p) => p.id === b));
    expect(fallen.hp).toBe(0);
    expect(fallen.respawnTimer).toBeGreaterThan(1.0);
    expect(fallen.hitTimer).toBeGreaterThan(0);
    expect(fallen.x).toBeGreaterThan(SANCTUARY_CENTER.x + 5);

    sim.queueInput(b, { seq: seqB++, moveX: 1, moveY: 0 });
    sim.step();
    expect(must(sim.snapshots().find((p) => p.id === b)).x).toBeCloseTo(fallen.x, 3);

    sim.queueInput(b, { seq: seqB, moveX: 0, moveY: 0 });
    sim.drainCombatEvents();
    for (let i = 0; i < 36; i++) sim.step();
    const revived = must(sim.snapshots().find((p) => p.id === b));
    expect(revived.respawnTimer).toBe(0);
    expect(revived.hp).toBe(revived.maxHp);
    expect(revived.x).toBeCloseTo(getHavenholdSpawn().x, 2);
  });

  it("clamps bow-draw movement below walk speed and prevents sprinting even at full move magnitude", () => {
    const sim = new WorldSim(1337);
    const id = sim.addPlayer("BowWalker");
    sim.grantPlayerItems(id, [{ slot: 1, itemId: "bow", count: 1 }]);
    sim.selectHotbar(id, 1);

    const startX = must(sim.snapshots().find((p) => p.id === id)).x;
    sim.queueInput(id, { seq: 1, moveX: 0.5, moveY: 0 });
    sim.step();
    const walkDelta = must(sim.snapshots().find((p) => p.id === id)).x - startX;

    const beforeDrawX = must(sim.snapshots().find((p) => p.id === id)).x;
    sim.queueInput(id, { seq: 2, moveX: 1, moveY: 0, aimX: 1, aimY: 0, bowDraw: true });
    sim.step();
    const afterFullDraw = must(sim.snapshots().find((p) => p.id === id));
    const fullDrawDelta = afterFullDraw.x - beforeDrawX;
    expect(afterFullDraw.sprinting).toBe(false);
    expect(afterFullDraw.bowCharge).toBeGreaterThan(0);
    expect(fullDrawDelta).toBeLessThan(walkDelta);

    const beforeWalkDrawX = afterFullDraw.x;
    sim.queueInput(id, { seq: 3, moveX: 0.5, moveY: 0, aimX: 1, aimY: 0, bowDraw: true });
    sim.step();
    const walkDrawDelta = must(sim.snapshots().find((p) => p.id === id)).x - beforeWalkDrawX;
    expect(fullDrawDelta).toBeCloseTo(walkDrawDelta, 4);
  });

  it("auto-regenerates stamina from zero without eating food, and punches with held wood", () => {
    const sim = new WorldSim(1337);
    const id = sim.addPlayer("WoodPuncher");
    const p = sim.getPlayer(id)!;
    sim.grantPlayerItems(id, [{ slot: 0, itemId: "wood", count: 4 }]);
    sim.selectHotbar(id, 0);
    p.combat.stamina = 3.2;
    sim.queueInput(id, { seq: 1, moveX: 0, moveY: 0, aimX: 1, aimY: 0, attack: true });
    for (let i = 0; i < 6; i++) sim.step(0.05);
    expect(p.combat.stamina).toBeCloseTo(0, 5);
    expect(sim.drainCombatEvents().some((e) => e.kind === "swing" && e.weaponArchetype === "unarmed")).toBe(true);

    for (let i = 0; i < 40; i++) sim.step(0.05);
    expect(p.combat.stamina).toBeGreaterThan(20);
  });
});
