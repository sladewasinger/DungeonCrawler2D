/** Coordinates DCC Floor Collapse Clock, Floor Boss fights, Stairwell Keystones/Descent, XP/Perks, and /floor commands. */
import { DEFAULT_FLOOR_DURATION_SEC, isFloorCollapseDisabled, type ClientMessage, type FloorClockSnapshot, type WorldChunkCache, type WorldEvent } from "@dc2d/engine";
import { FloorBossCoordinator } from "../bosses/floorBossAi.js";
import type { CombatWorld } from "../combatSim.js";
import type { SimPlayer } from "../survival/worldPersistenceSync.js";
import { FloorTimerSim } from "./floorTimerSim.js";
import {
  awardPlayerProgressionXp, computeKillXp, pickPlayerMilestonePerk, resetPlayerForHardcoreLoss,
} from "./xpTracker.js";

export interface FloorCoordinatorHost {
  readonly worldSeed: number;
  readonly combat: CombatWorld;
  readonly cache: WorldChunkCache;
  readonly getPlayer: (id: string) => SimPlayer | undefined;
  readonly activePlayers: () => Iterable<SimPlayer>;
  readonly persistPlayer: (p: SimPlayer) => void;
}

export class FloorCoordinator {
  readonly timer: FloorTimerSim;
  readonly boss = new FloorBossCoordinator();
  private readonly hardcoreHandled = new Set<string>();

  constructor(opts: { readonly worldSeed: number; readonly floorDurationSec?: number | undefined; readonly hardcore?: boolean | undefined }) {
    this.timer = new FloorTimerSim({ worldSeed: opts.worldSeed, durationSec: opts.floorDurationSec, hardcore: opts.hardcore });
  }

  get clock(): FloorClockSnapshot {
    return this.timer.clock;
  }

  attachCombatHooks(host: FloorCoordinatorHost): void {
    const prevKill = host.combat.ecology.onCreatureKilled;
    host.combat.ecology.onCreatureKilled = (info) => {
      prevKill?.(info);
      this.onCreatureKilled(host, info);
    };
    const prevDisc = host.combat.onDiscoveryEvent;
    host.combat.onDiscoveryEvent = (info) => {
      prevDisc?.(info);
      const p = host.getPlayer(info.playerId);
      if (!p) return;
      const ev: WorldEvent[] = [];
      const xp = info.kind === "attune-waystone" ? 45 : 35;
      awardPlayerProgressionXp({ player: p, crawlerXp: xp, mastery: { kind: "exploration", xp: 20 }, worldSeed: host.worldSeed, events: ev });
      for (const e of ev) host.combat.pushEvent(e);
    };
    host.combat.harvester.onHarvestBreak = ({ actorId }) => {
      const p = host.getPlayer(actorId);
      if (!p) return;
      const ev: WorldEvent[] = [];
      awardPlayerProgressionXp({ player: p, crawlerXp: 12, mastery: { kind: "harvesting", xp: 15 }, worldSeed: host.worldSeed, events: ev });
      for (const e of ev) host.combat.pushEvent(e);
    };
    host.combat.ecology.onBackstab = (attackerId) => {
      const p = host.getPlayer(attackerId);
      if (!p) return;
      const ev: WorldEvent[] = [];
      awardPlayerProgressionXp({ player: p, crawlerXp: 15, mastery: { kind: "stealth", xp: 20 }, worldSeed: host.worldSeed, events: ev });
      for (const e of ev) host.combat.pushEvent(e);
    };
  }

  private onCreatureKilled(
    host: FloorCoordinatorHost,
    info: Parameters<NonNullable<CombatWorld["ecology"]["onCreatureKilled"]>>[0],
  ): void {
    const ev: WorldEvent[] = [];
    const xp = computeKillXp({ kind: info.kind, dangerTier: info.dangerTier, isElite: info.isElite });
    if (info.killerId) {
      const p = host.getPlayer(info.killerId);
      if (p) {
        awardPlayerProgressionXp({ player: p, crawlerXp: xp, mastery: { kind: "combat", xp: Math.max(10, Math.round(xp * 0.4)) }, worldSeed: host.worldSeed, events: ev });
        host.persistPlayer(p);
      }
    }
    if (info.kind === "warden-boss") {
      this.boss.markDefeated({ x: info.x, y: info.y, actorId: info.killerId, events: ev });
      this.timer.unlockStairwell({ cache: host.cache, events: ev, actorId: info.killerId, reason: "The Ironbound Warden fell!" });
    }
    for (const e of ev) host.combat.pushEvent(e);
  }

  private handleHardcoreFatal(p: SimPlayer, events: WorldEvent[]): void {
    if (!this.timer.clock.hardcore || this.hardcoreHandled.has(p.id)) return;
    this.hardcoreHandled.add(p.id);
    resetPlayerForHardcoreLoss(p, events);
  }

  private checkPlayerHardcoreDeaths(players: Iterable<SimPlayer>, events: WorldEvent[]): void {
    for (const p of players) {
      if (p.combat.hp > 0 && p.combat.respawnTimer <= 0) {
        this.hardcoreHandled.delete(p.id);
        continue;
      }
      if (p.combat.respawnTimer > 0) this.handleHardcoreFatal(p, events);
    }
  }

  step(opts: { readonly dtSeconds: number; readonly host: FloorCoordinatorHost }): void {
    const { dtSeconds, host } = opts;
    const events: WorldEvent[] = [];
    const players = Array.from(host.activePlayers());
    this.timer.step({
      dtSeconds, players, cache: host.cache, events,
      onFatal: (p) => this.handleHardcoreFatal(p, events),
    });
    this.boss.step({
      floorNumber: this.timer.clock.floorNumber, stairwellPos: this.timer.stairwellPos(),
      dt: dtSeconds, ecology: host.combat.ecology, cache: host.cache, players, events,
    });
    this.checkPlayerHardcoreDeaths(players, events);
    for (const e of events) host.combat.pushEvent(e);
  }

  advanceFloor(host: FloorCoordinatorHost, actor?: SimPlayer): void {
    const nextFloor = this.timer.clock.floorNumber + 1;
    this.timer.resetForFloor({ floorNumber: nextFloor, worldSeed: host.worldSeed, cache: host.cache });
    this.boss.resetForFloor();
    host.combat.ecology.resetForFloor();
    const ev: WorldEvent[] = [{
      kind: "hubNotice", x: 0.5, y: 0.5, ...(actor ? { actorId: actor.id } : {}),
      label: `Floor ${nextFloor} Reached!`, subtitle: "The Descent Clock has reset for deeper perils",
    }];
    for (const p of host.activePlayers()) {
      p.x = 0.5;
      p.y = 0.5;
      p.elevation = 0;
      awardPlayerProgressionXp({ player: p, crawlerXp: 150, mastery: { kind: "exploration", xp: 60 }, worldSeed: host.worldSeed, events: ev });
      host.persistPlayer(p);
    }
    for (const e of ev) host.combat.pushEvent(e);
  }

  private syncFloorDeltas(file: { readonly litBraziers?: readonly string[] | undefined; readonly stairwellUnlocked?: boolean | undefined }, cache: WorldChunkCache): void {
    const cur = cache.worldDeltaSnapshot();
    cache.applyWorldDeltaSnapshot({
      ...cur,
      ...(file.litBraziers?.length ? { litBraziers: file.litBraziers } : {}),
      ...(file.stairwellUnlocked ? { stairwellUnlocked: true } : {}),
    });
  }

  private hydrateFloorTimer(file: { readonly floorNumber?: number | undefined; readonly collapseRemainingSec?: number | undefined }, cache: WorldChunkCache): void {
    const floorNum = file.floorNumber ?? 1;
    if (floorNum > 1) {
      this.timer.hydrateFromWorld({ floorNumber: floorNum, remainingSec: file.collapseRemainingSec ?? DEFAULT_FLOOR_DURATION_SEC, worldSeed: cache.worldSeed, cache });
      return;
    }
    if (file.collapseRemainingSec === undefined) return;
    if (file.collapseRemainingSec <= 0) this.timer.resetForFloor({ floorNumber: 1, worldSeed: cache.worldSeed, cache });
    else this.timer.hydrateFromWorld({ floorNumber: 1, remainingSec: file.collapseRemainingSec, worldSeed: cache.worldSeed, cache });
  }

  hydrateWorldDeltas(file: { readonly floorNumber?: number | undefined; readonly collapseRemainingSec?: number | undefined; readonly stairwellUnlocked?: boolean | undefined; readonly litBraziers?: readonly string[] | undefined }, cache: WorldChunkCache): void {
    this.hydrateFloorTimer(file, cache);
    if (file.litBraziers?.length || file.stairwellUnlocked) this.syncFloorDeltas(file, cache);
  }

  private handleInsertKeystone(player: SimPlayer, pedestalId: string, host: FloorCoordinatorHost): boolean {
    const ev: WorldEvent[] = [];
    const ok = this.timer.insertKeystone({ player, pedestalId, cache: host.cache, events: ev });
    for (const e of ev) host.combat.pushEvent(e);
    if (ok) host.persistPlayer(player);
    return ok;
  }

  handleMessage(opts: { readonly msg: ClientMessage; readonly player: SimPlayer; readonly host: FloorCoordinatorHost }): boolean {
    const { msg, player, host } = opts;
    if (msg.t === "pickPerk") {
      const ok = pickPlayerMilestonePerk({ player, perkId: msg.perkId, worldSeed: host.worldSeed });
      if (ok) host.persistPlayer(player);
      return ok;
    }
    if (msg.t === "insertKeystone") return this.handleInsertKeystone(player, msg.pedestalId, host);
    if (msg.t === "descendStairwell" && this.timer.canDescend(player)) { this.advanceFloor(host, player); return true; }
    return false;
  }

  private cmdBoss(player: SimPlayer, host: FloorCoordinatorHost): string {
    const sw = this.timer.stairwellPos();
    player.x = sw.x; player.y = sw.y + 4;
    player.elevation = host.cache.tileAt(Math.floor(player.x), Math.floor(player.y)).elevation;
    return `Teleported near Floor ${this.clock.floorNumber} Stairwell (${Math.round(sw.x)}, ${Math.round(sw.y)}).`;
  }

  private cmdXp(player: SimPlayer, host: FloorCoordinatorHost, num: number): string {
    if (!Number.isFinite(num) || num <= 0) return "Usage: /floor xp <amount>";
    const ev: WorldEvent[] = [];
    awardPlayerProgressionXp({ player, crawlerXp: num, worldSeed: host.worldSeed, events: ev });
    for (const e of ev) host.combat.pushEvent(e);
    return `Granted +${Math.round(num)} XP (Lv ${player.progression.level}).`;
  }

  private cmdUnlock(player: SimPlayer, host: FloorCoordinatorHost): string {
    const ev: WorldEvent[] = [];
    this.timer.unlockStairwell({ cache: host.cache, events: ev, actorId: player.id, reason: "Unsealed by command" });
    for (const e of ev) host.combat.pushEvent(e);
    return `Floor ${this.clock.floorNumber} stairwell unsealed.`;
  }

  private cmdTime(num: number): string {
    if (isFloorCollapseDisabled(this.clock.floorNumber)) return `Floor ${this.clock.floorNumber} collapse is currently disabled.`;
    if (!Number.isFinite(num)) return "Usage: /floor time <seconds>";
    this.timer.setRemainingSec(num);
    return `Floor ${this.clock.floorNumber} timer: ${Math.round(this.clock.remainingSec)}s (${this.clock.phase}).`;
  }

  private cmdHardcore(rawArg?: string | undefined): string {
    const next = rawArg === "off" ? false : (rawArg === "on" || !this.clock.hardcore);
    this.timer.setHardcore(next);
    return `Hardcore mode: ${next ? "ON" : "OFF"}`;
  }

  private cmdReset(host: FloorCoordinatorHost): string {
    this.timer.setHardcore(false);
    this.timer.resetForFloor({ floorNumber: 1, worldSeed: host.worldSeed, cache: host.cache });
    this.boss.resetForFloor();
    host.combat.ecology.resetForFloor();
    return "Floor 1 reset (active, non-hardcore).";
  }

  private runCollapseSub(sub: "storm" | "collapse"): string {
    if (isFloorCollapseDisabled(this.clock.floorNumber)) return `Floor ${this.clock.floorNumber} collapse is currently disabled.`;
    if (sub === "storm") {
      this.timer.forceStorm();
      return `Floor ${this.clock.floorNumber} Collapse Storm started (60s).`;
    }
    this.timer.forceCollapse();
    return `Floor ${this.clock.floorNumber} collapsed.`;
  }

  runCommand(opts: { readonly host: FloorCoordinatorHost; readonly player: SimPlayer; readonly sub: string; readonly rawArg?: string | undefined; readonly value?: number | undefined }): string {
    const sub = opts.sub.toLowerCase();
    const num = opts.value ?? (opts.rawArg !== undefined ? Number(opts.rawArg) : NaN);
    const map: Readonly<Record<string, () => string>> = {
      time: () => this.cmdTime(num),
      storm: () => this.runCollapseSub("storm"),
      collapse: () => this.runCollapseSub("collapse"),
      hardcore: () => this.cmdHardcore(opts.rawArg),
      reset: () => this.cmdReset(opts.host),
      unlock: () => this.cmdUnlock(opts.player, opts.host),
      next: () => { this.advanceFloor(opts.host, opts.player); return `Descended to Floor ${this.clock.floorNumber}.`; },
      descend: () => { this.advanceFloor(opts.host, opts.player); return `Descended to Floor ${this.clock.floorNumber}.`; },
      boss: () => this.cmdBoss(opts.player, opts.host),
      stairwell: () => this.cmdBoss(opts.player, opts.host),
      xp: () => this.cmdXp(opts.player, opts.host, num),
    };
    return map[sub]?.() ?? `Floor ${this.clock.floorNumber} | ${Math.round(this.clock.remainingSec)}s | ${this.clock.phase} | unlocked=${this.clock.stairwellUnlocked} | hc=${this.clock.hardcore}`;
  }
}
