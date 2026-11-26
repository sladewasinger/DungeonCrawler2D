/** Integration tests for Floor Boss, Phase 2 adds, Stairwell unlock/descent, and 3x Keystone pedestals. */
import { PropKind } from "@dc2d/contracts";
import { scaleWardenBossMaxHp } from "@dc2d/content";
import { worldToChunkCoord } from "@dc2d/engine";
import { describe, expect, it } from "vitest";
import { WorldSim } from "../worldSim.js";

describe("Floor Boss, Stairwell Descent & 3x Keystones", () => {
  it("[REQ-P10-09][REQ-P10-10][REQ-P10-11][REQ-P10-12][REQ-P10-13] spawns The Ironbound Warden at Stairwell, triggers Phase 2 <50% HP with 2 Skeletons, and unlocks Floor 2 descent", () => {
    const sim = new WorldSim(1337);
    const pId = sim.addPlayer("Slayer");
    const player = sim.getPlayer(pId)!;
    player.combat.godMode = true;
    sim.handleFloorSlash(pId, ["boss"]);

    for (let i = 0; i < 5; i++) sim.step(0.05);
    expect(sim.handleFloorMessage(pId, { t: "descendStairwell", seq: 0 })).toBe(false);
    const boss = sim.floor.boss.findActiveWarden(sim.combat.ecology);
    expect(boss).toBeDefined();
    expect(boss!.maxHp).toBe(scaleWardenBossMaxHp(1));
    expect(sim.bossHudFor(pId)?.phase).toBe(1);

    // Trigger Phase 2 (<50% HP) -> spawns 2 Skeletons
    const preSkel = sim.combat.ecology.list.filter((e) => e.kind === "skeleton" && !e.corpse).length;
    sim.combat.ecology.damageEntity({
      entity: boss!, damage: Math.floor(boss!.maxHp * 0.6), dirX: 1, dirY: 0,
      goreStyle: "chunk-spray", actorId: pId, events: [],
    });
    sim.step(0.05);
    const postSkel = sim.combat.ecology.list.filter((e) => e.kind === "skeleton" && !e.corpse).length;
    expect(postSkel).toBeGreaterThanOrEqual(preSkel + 2);
    expect(sim.bossHudFor(pId)?.phase).toBe(2);

    // Defeat Warden -> unlocks stairwell & grants +500 XP
    const xpBefore = player.progression.level * 1000 + player.progression.xp;
    sim.combat.ecology.damageEntity({
      entity: boss!, damage: boss!.hp + 50, dirX: 1, dirY: 0,
      goreStyle: "chunk-spray", actorId: pId, events: [],
    });
    expect(sim.floor.clock.stairwellUnlocked).toBe(true);
    expect(player.progression.level * 1000 + player.progression.xp).toBeGreaterThan(xpBefore);

    // Move right onto stairwell and descend to Floor 2
    const sw = sim.floor.timer.stairwellPos();
    player.x = sw.x;
    player.y = sw.y;
    const descended = sim.handleFloorMessage(pId, { t: "descendStairwell", seq: 2 });
    expect(descended).toBe(true);
    expect(sim.floor.clock.floorNumber).toBe(2);
    expect(sim.floor.clock.stairwellUnlocked).toBe(false);
    expect(player.x).toBe(0.5);
  });

  it("supports alternate non-combat stairwell unlock by inserting 3x Floor Seal Keystones", () => {
    const sim = new WorldSim(1337);
    const pId = sim.addPlayer("Pacifist");
    sim.handleFloorSlash(pId, ["boss"]);
    sim.handleAdminAction(pId, { action: "give", itemId: "floor-seal-keystone", count: 3 });

    const sw = sim.floor.timer.stairwellPos();
    const cx = worldToChunkCoord(Math.floor(sw.x));
    const cy = worldToChunkCoord(Math.floor(sw.y));
    const lockedChunk = sim.cache.getChunk(cx, cy);
    expect(lockedChunk.props.some((p) => p.kind === PropKind.StairwellSealed)).toBe(true);

    for (let i = 0; i < 3; i++) {
      const ok = sim.handleFloorMessage(pId, { t: "insertKeystone", pedestalId: `seal-pedestal:${i}`, seq: i + 1 });
      expect(ok).toBe(true);
    }
    expect(sim.floor.clock.stairwellUnlocked).toBe(true);
    expect(sim.cache.getChunk(cx, cy).props.some((p) => p.kind === PropKind.StairwellOpen)).toBe(true);
  });
});
