/** Integration tests for Crawler XP, Perk Drafts, 4 Masteries, DCC Collapse Storm, and Hardcore mode. */
import { getHavenholdSpawn } from "@dc2d/engine";
import { describe, expect, it } from "vitest";
import { WorldSim } from "../worldSim.js";

describe("Crawler Progression, DCC Countdown & Hardcore", () => {
  it("[REQ-P10-01][REQ-P10-03][REQ-P10-04] grants kill/backstab XP, unlocks 1-of-3 Perk Drafts, applies stat perks, and levels Masteries", () => {
    const sim = new WorldSim(1337);
    const pId = sim.addPlayer("Crawler");
    const player = sim.getPlayer(pId)!;
    const msg = sim.handleFloorSlash(pId, ["xp", "120"]);
    expect(msg).toContain("Lv 2");
    expect(player.progression.level).toBe(2);
    const choices = player.progression.pendingDraftChoices ?? [];
    expect(choices.length).toBe(3);

    const drafted = sim.handleFloorMessage(pId, { t: "pickPerk", perkId: choices[0]!, seq: 1 });
    expect(drafted).toBe(true);
    expect(player.progression.chosenPerks).toContain(choices[0]);
    expect(player.progression.pendingDraftChoices).toBeUndefined();

    // Verify backstab & harvest hooks increase masteries
    sim.combat.ecology.onBackstab?.(pId);
    sim.combat.harvester.onHarvestBreak?.({ actorId: pId, prop: sim.cache.getChunk(0, 0).props[0]! });
    expect(player.progression.masteries.stealth.xp).toBeGreaterThan(0);
    expect(player.progression.masteries.harvesting.xp).toBeGreaterThan(0);
  });

  it("[REQ-P10-05][REQ-P10-06][REQ-P10-07][REQ-P10-15] drives warning -> 60s storm damage -> Softcore collapse keeping perks/level while clearing floor gold", () => {
    const sim = new WorldSim(1337, { floorDurationSec: 320, hardcore: false });
    const pId = sim.addPlayer("Runner");
    const player = sim.getPlayer(pId)!;
    sim.handleFloorSlash(pId, ["next"]);
    sim.handleFloorSlash(pId, ["xp", "120"]);
    const perk = player.progression.pendingDraftChoices![0]!;
    sim.handleFloorMessage(pId, { t: "pickPerk", perkId: perk, seq: 1 });
    player.gold = 300;
    player.x = 120;
    player.y = 0;

    expect(sim.floor.clock.phase).toBe("active");
    sim.handleFloorSlash(pId, ["time", "250"]);
    expect(sim.floor.clock.phase).toBe("warning");

    // Enter Storm with player strictly outside max safe radius around stairwell
    sim.handleFloorSlash(pId, ["storm"]);
    expect(sim.floor.clock.phase).toBe("storm");
    const sw = sim.floor.timer.stairwellPos();
    player.x = sw.x + 320;
    player.y = sw.y;
    const hpBefore = player.combat.hp;
    for (let i = 0; i < 20; i++) sim.step(0.05);
    expect(player.combat.hp).toBeLessThan(hpBefore);

    // Move inside Sanctuary spawn before collapse -> survives collapse
    const spawn = getHavenholdSpawn();
    player.x = spawn.x;
    player.y = spawn.y;
    player.combat.hp = 100;
    sim.handleFloorSlash(pId, ["collapse"]);
    for (let i = 0; i < 12; i++) sim.step(0.05);
    expect(player.combat.hp).toBe(100);

    // Softcore collapse outside Sanctuary deals fatal damage, keeps level & chosenPerks, and respawns cleanly at spawn
    player.x = 140;
    sim.handleFloorSlash(pId, ["collapse"]);
    for (let i = 0; i < 15; i++) sim.step(0.05);
    expect(player.combat.hp).toBe(0);
    expect(player.progression.level).toBe(2);
    expect(player.progression.chosenPerks).toContain(perk);
    sim.respawnPlayer(pId);
    expect(player.x).toBeCloseTo(spawn.x, 2);
  });

  it("[REQ-P10-08] resets progression & inventory in Hardcore Mode upon fatal death", () => {
    const sim = new WorldSim(1337, { floorDurationSec: 120, hardcore: true });
    const pId = sim.addPlayer("Ironman");
    const player = sim.getPlayer(pId)!;
    sim.handleFloorSlash(pId, ["next"]);
    sim.handleFloorSlash(pId, ["xp", "250"]);
    player.gold = 450;
    expect(player.progression.level).toBeGreaterThan(1);

    player.x = 135;
    player.y = 0;
    sim.handleFloorSlash(pId, ["collapse"]);
    for (let i = 0; i < 15; i++) sim.step(0.05);
    expect(player.progression.level).toBe(1);
    expect(player.gold).toBe(0);
    expect(player.x).toBe(0.5);
  });

  it("[REQ-P14-68] disables Floor 1 collapse countdown, storms, and lethal hazards outside Newbury", () => {
    const sim = new WorldSim(1337, { floorDurationSec: 120, hardcore: false });
    const pId = sim.addPlayer("Explorer");
    const player = sim.getPlayer(pId)!;
    player.x = -120;
    player.y = 0;
    const startRem = sim.floor.clock.remainingSec;

    for (let i = 0; i < 100; i++) sim.step(20);
    expect(sim.floor.clock.floorNumber).toBe(1);
    expect(sim.floor.clock.remainingSec).toBe(startRem);
    expect(sim.floor.clock.phase).toBe("active");

    sim.handleFloorSlash(pId, ["storm"]);
    sim.handleFloorSlash(pId, ["collapse"]);
    expect(sim.floor.clock.phase).toBe("active");
    expect(player.combat.hp).toBe(player.combat.maxHp);

    sim.floor.hydrateWorldDeltas({ floorNumber: 1, collapseRemainingSec: 0 }, sim.cache);
    expect(sim.floor.clock.phase).toBe("active");
    expect(sim.floor.clock.remainingSec).toBeGreaterThan(0);
  });
});
