/** Authoritative Floor Boss coordinator for The Ironbound Warden (scaling, Phase 2 <50% adds, Seismic Slam, HUD). */
import { IRONBOUND_WARDEN_SPEC, scaleWardenBossMaxHp } from "@dc2d/content";
import type { BossHudSnapshot, WorldChunkCache, WorldEvent } from "@dc2d/engine";
import { applyIncomingPlayerHit, type CombatPlayerRef } from "../combatActions.js";
import type { WildlifeEntity } from "../wildlife/creatureSpecs.js";
import type { WorldEcology } from "../wildlife/worldEcology.js";

export class FloorBossCoordinator {
  private phase: 1 | 2 = 1;
  private defeated = false;
  private slamTimer = 4.2;

  resetForFloor(): void {
    this.phase = 1;
    this.defeated = false;
    this.slamTimer = 4.2;
  }

  findActiveWarden(ecology: WorldEcology): WildlifeEntity | undefined {
    return ecology.list.find((e) => e.kind === "warden-boss" && !e.corpse && e.hp > 0);
  }

  private ensureBossScaled(boss: WildlifeEntity, floorNumber: number): void {
    const targetMax = scaleWardenBossMaxHp(floorNumber);
    if (boss.maxHp === targetMax) return;
    const ratio = boss.maxHp > 0 ? boss.hp / boss.maxHp : 1;
    boss.maxHp = targetMax;
    boss.hp = Math.max(1, Math.round(targetMax * ratio));
  }

  private triggerPhase2(opts: {
    readonly boss: WildlifeEntity;
    readonly stairwellPos: { readonly x: number; readonly y: number };
    readonly ecology: WorldEcology;
    readonly events: WorldEvent[];
  }): void {
    const { boss, stairwellPos, ecology, events } = opts;
    this.phase = 2;
    boss.speedMult = Math.max(boss.speedMult, 1.18);
    boss.damageMult = Math.max(boss.damageMult, 1.15);
    boss.attackCooldown *= IRONBOUND_WARDEN_SPEC.phase2CooldownMult;
    for (let i = 0; i < IRONBOUND_WARDEN_SPEC.phase2SummonCount; i++) {
      const ang = i * Math.PI + 0.6;
      const add = ecology.spawnEntity({
        kind: "skeleton",
        x: stairwellPos.x + Math.cos(ang) * 4.5,
        y: stairwellPos.y + Math.sin(ang) * 4.5,
        homeRadius: 14,
        poiId: boss.poiId,
        packId: boss.packId,
        packSlot: 10 + i,
      });
      add.targetPlayerId = boss.targetPlayerId;
      add.targetKind = boss.targetKind;
      add.suspicion = 1;
    }
    events.push({
      kind: "hubNotice", x: boss.x, y: boss.y, actorId: boss.id,
      label: "Warden Enraged — Phase 2!", subtitle: "Skeleton Sentinels summoned to defend the Stairwell!",
    });
  }

  private applySlamShockwaveHits(opts: {
    readonly boss: WildlifeEntity; readonly slamRadius: number; readonly cache: WorldChunkCache;
    readonly players: readonly CombatPlayerRef[]; readonly events: WorldEvent[];
  }): void {
    const rawDmg = Math.round(IRONBOUND_WARDEN_SPEC.baseDamage * (IRONBOUND_WARDEN_SPEC.attacks[1]?.damageMult ?? 1.35));
    for (const p of opts.players) {
      if (p.combat.respawnTimer > 0 || Math.hypot(p.x - opts.boss.x, p.y - opts.boss.y) > opts.slamRadius) continue;
      applyIncomingPlayerHit({
        cache: opts.cache, target: p, attackerOrigin: opts.boss, attackerId: opts.boss.id, rawDamage: rawDmg,
        goreStyle: "chunk-spray", attackerIsPlayer: false, heavy: true, shakePx: 4.5, events: opts.events,
      });
    }
  }

  private stepSeismicSlam(opts: {
    readonly boss: WildlifeEntity; readonly dt: number; readonly cache: WorldChunkCache;
    readonly players: readonly CombatPlayerRef[]; readonly events: WorldEvent[];
  }): void {
    const { boss, dt, cache, players, events } = opts;
    this.slamTimer = Math.max(0, this.slamTimer - dt);
    if (this.slamTimer > 0 || boss.staggerTimer > 0) return;
    const slamRadius = IRONBOUND_WARDEN_SPEC.attacks[1]?.shockwaveRadius ?? 3.2;
    if (!players.some((p) => p.combat.respawnTimer <= 0 && Math.hypot(p.x - boss.x, p.y - boss.y) <= slamRadius)) return;
    this.slamTimer = this.phase === 2 ? 4.0 : 5.2;
    events.push({ kind: "slamImpact", x: boss.x, y: boss.y, actorId: boss.id, value: slamRadius, shakePx: 5.5 });
    this.applySlamShockwaveHits({ boss, slamRadius, cache, players, events });
  }

  step(opts: {
    readonly floorNumber: number;
    readonly stairwellPos: { readonly x: number; readonly y: number };
    readonly dt: number;
    readonly ecology: WorldEcology;
    readonly cache: WorldChunkCache;
    readonly players: readonly CombatPlayerRef[];
    readonly events: WorldEvent[];
  }): void {
    if (this.defeated) return;
    const boss = this.findActiveWarden(opts.ecology);
    if (!boss) return;
    this.ensureBossScaled(boss, opts.floorNumber);
    if (this.phase === 1 && boss.hp <= boss.maxHp * IRONBOUND_WARDEN_SPEC.phase2ThresholdRatio) {
      this.triggerPhase2({ boss, stairwellPos: opts.stairwellPos, ecology: opts.ecology, events: opts.events });
    }
    this.stepSeismicSlam({ boss, dt: opts.dt, cache: opts.cache, players: opts.players, events: opts.events });
  }

  markDefeated(opts: { readonly x: number; readonly y: number; readonly actorId?: string | undefined; readonly events: WorldEvent[] }): void {
    this.defeated = true;
    opts.events.push({
      kind: "hubNotice", x: opts.x, y: opts.y, ...(opts.actorId ? { actorId: opts.actorId } : {}),
      label: "The Ironbound Warden Defeated!", subtitle: "Stairwell unsealed & +500 Crawler XP earned!",
    });
  }

  hudForPlayer(player: CombatPlayerRef, ecology: WorldEcology): BossHudSnapshot | undefined {
    if (this.defeated) return undefined;
    const boss = this.findActiveWarden(ecology);
    if (!boss || Math.hypot(boss.x - player.x, boss.y - player.y) > IRONBOUND_WARDEN_SPEC.hudRadiusTiles) return undefined;
    return {
      id: boss.id,
      name: boss.title ?? IRONBOUND_WARDEN_SPEC.name,
      hp: Math.max(0, Math.round(boss.hp)),
      maxHp: Math.max(1, Math.round(boss.maxHp)),
      phase: this.phase,
    };
  }
}
