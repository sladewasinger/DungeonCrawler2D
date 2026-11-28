/** Authoritative DCC Floor Collapse Countdown, 60s Storm hazard, Stairwell Keystones, and Hardcore enforcement. */
import {
  DEFAULT_FLOOR_DURATION_SEC, STORM_DPS, STORM_DURATION_SEC, WorldChunkCache,
  computeFloorStairwellPos, computeStormSafeRadius, consumeItemFromSlots, createFloorClockState,
  isFloorCollapseDisabled, isInWorldSanctuary, resolveCollapsePhase, sanitizeFloorDurationSec, stepFloorClock,
  type FloorClockSnapshot, type WorldEvent,
} from "@dc2d/engine";
import { clearPlayerCombatOnFatal } from "../combat/playerCombatHits.js";
import type { SimPlayer } from "../survival/worldPersistenceSync.js";

const VALID_PEDESTAL_IDS = new Set(["seal-pedestal:0", "seal-pedestal:1", "seal-pedestal:2"]);

export class FloorTimerSim {
  clock: FloorClockSnapshot;
  private readonly litPedestals = new Set<string>();
  private defaultDurationSec: number;
  private stormDamageAcc = 0;

  constructor(opts: {
    readonly worldSeed: number;
    readonly floorNumber?: number | undefined;
    readonly durationSec?: number | undefined;
    readonly hardcore?: boolean | undefined;
  }) {
    this.defaultDurationSec = sanitizeFloorDurationSec(opts.durationSec ?? DEFAULT_FLOOR_DURATION_SEC);
    const floor = Math.max(1, Math.floor(opts.floorNumber ?? 1));
    const sw = computeFloorStairwellPos(opts.worldSeed, floor);
    this.clock = createFloorClockState({
      floorNumber: floor,
      durationSec: this.defaultDurationSec,
      hardcore: Boolean(opts.hardcore),
      stairwellX: sw.x,
      stairwellY: sw.y,
    });
  }

  stairwellPos(): { readonly x: number; readonly y: number } {
    return { x: this.clock.stairwellX, y: this.clock.stairwellY };
  }

  pedestalsLitCount(): number {
    return this.litPedestals.size;
  }

  hydrateFromWorld(opts: {
    readonly floorNumber: number;
    readonly remainingSec: number;
    readonly worldSeed: number;
    readonly cache: WorldChunkCache;
  }): void {
    const floor = Math.max(1, Math.floor(opts.floorNumber));
    const sw = computeFloorStairwellPos(opts.worldSeed, floor);
    opts.cache.setFloorNumber(floor);
    const collapseOff = isFloorCollapseDisabled(floor);
    const rem = collapseOff ? this.defaultDurationSec : Math.max(0, opts.remainingSec);
    this.clock = {
      ...this.clock,
      floorNumber: floor,
      remainingSec: rem,
      stormRemainingSec: STORM_DURATION_SEC,
      phase: collapseOff ? "active" : resolveCollapsePhase(rem, STORM_DURATION_SEC),
      stairwellX: sw.x,
      stairwellY: sw.y,
    };
  }

  resetForFloor(opts: {
    readonly floorNumber: number;
    readonly worldSeed: number;
    readonly cache: WorldChunkCache;
    readonly durationSec?: number | undefined;
  }): void {
    if (opts.durationSec !== undefined) this.defaultDurationSec = sanitizeFloorDurationSec(opts.durationSec);
    const floor = Math.max(1, Math.floor(opts.floorNumber));
    const sw = computeFloorStairwellPos(opts.worldSeed, floor);
    this.litPedestals.clear();
    opts.cache.setFloorNumber(floor);
    opts.cache.setPedestalsLit(0);
    opts.cache.setStairwellUnlocked(false, sw);
    this.stormDamageAcc = 0;
    this.clock = createFloorClockState({
      floorNumber: floor,
      durationSec: this.defaultDurationSec,
      hardcore: this.clock.hardcore,
      stairwellX: sw.x,
      stairwellY: sw.y,
    });
  }

  setRemainingSec(sec: number): void {
    if (isFloorCollapseDisabled(this.clock.floorNumber)) return;
    const rem = Math.max(0, sec);
    const storm = STORM_DURATION_SEC;
    this.clock = {
      ...this.clock,
      remainingSec: rem,
      stormRemainingSec: storm,
      phase: resolveCollapsePhase(rem, storm),
    };
  }

  forceStorm(): void {
    if (isFloorCollapseDisabled(this.clock.floorNumber)) return;
    this.clock = { ...this.clock, remainingSec: 0, stormRemainingSec: STORM_DURATION_SEC, phase: "storm" };
  }

  forceCollapse(): void {
    if (isFloorCollapseDisabled(this.clock.floorNumber)) return;
    this.clock = { ...this.clock, remainingSec: 0, stormRemainingSec: 0, phase: "collapsed" };
  }

  setHardcore(hardcore: boolean): void {
    this.clock = { ...this.clock, hardcore };
  }

  unlockStairwell(opts: {
    readonly cache: WorldChunkCache;
    readonly events: WorldEvent[];
    readonly actorId?: string | undefined;
    readonly reason: string;
  }): boolean {
    if (this.clock.stairwellUnlocked) return false;
    const sw = this.stairwellPos();
    this.clock = { ...this.clock, stairwellUnlocked: true };
    opts.cache.setStairwellUnlocked(true, sw);
    opts.events.push({
      kind: "vaultUnlock", x: sw.x, y: sw.y, ...(opts.actorId ? { actorId: opts.actorId } : {}),
      label: "Stairwell Unsealed!", subtitle: opts.reason, poiCategory: "lair",
    });
    return true;
  }

  insertKeystone(opts: {
    readonly player: SimPlayer;
    readonly pedestalId: string;
    readonly cache: WorldChunkCache;
    readonly events: WorldEvent[];
  }): boolean {
    const { player, pedestalId, cache, events } = opts;
    if (!VALID_PEDESTAL_IDS.has(pedestalId) || this.litPedestals.has(pedestalId)) return false;
    const sw = this.stairwellPos();
    if (Math.hypot(player.x - sw.x, player.y - sw.y) > 8.5) return false;
    if (!consumeItemFromSlots(player.inventory.slots, "floor-seal-keystone", 1)) return false;
    player.inventoryRev += 1;
    this.litPedestals.add(pedestalId);
    cache.setPedestalsLit(this.litPedestals.size);
    events.push({
      kind: "hubNotice", x: player.x, y: player.y, actorId: player.id,
      label: `Pedestal Lit (${this.litPedestals.size}/3)`, subtitle: "Floor Seal Keystone resonated with the Stairwell",
    });
    if (this.litPedestals.size >= 3) {
      this.unlockStairwell({ cache, events, actorId: player.id, reason: "All 3 Floor Seal Keystones inserted!" });
    }
    return true;
  }

  canDescend(player: SimPlayer): boolean {
    if (!this.clock.stairwellUnlocked) return false;
    return Math.hypot(player.x - this.clock.stairwellX, player.y - this.clock.stairwellY) <= 3.6;
  }

  private emitPhaseAnnouncement(prevPhase: FloorClockSnapshot["phase"], events: WorldEvent[]): void {
    const nextPhase = this.clock.phase;
    if (prevPhase === nextPhase) return;
    const sw = this.stairwellPos();
    if (nextPhase === "warning") {
      events.push({ kind: "hubNotice", x: sw.x, y: sw.y, label: "Collapse Imminent!", subtitle: "Less than 5 minutes until Floor Collapse Storm" });
    } else if (nextPhase === "storm") {
      events.push({ kind: "hubNotice", x: sw.x, y: sw.y, label: "Floor Collapse Storm!", subtitle: "Reach the Stairwell safe zone before collapse!" });
    } else if (nextPhase === "collapsed") {
      events.push({ kind: "hubNotice", x: sw.x, y: sw.y, label: "Floor Collapsed!", subtitle: "The outer dungeon has been consumed!" });
    }
  }

  private isProtectedFromHazard(opts: { readonly p: SimPlayer; readonly safeR: number; readonly cache: WorldChunkCache }): boolean {
    const { p, safeR, cache } = opts;
    if (p.combat.godMode || p.combat.respawnTimer > 0 || isInWorldSanctuary(cache, p.x, p.y)) return true;
    const distSw = Math.hypot(p.x - this.clock.stairwellX, p.y - this.clock.stairwellY);
    return this.clock.phase === "storm" && distSw <= safeR;
  }

  private applyPlayerHazardTick(opts: {
    readonly p: SimPlayer; readonly safeR: number; readonly stepDt: number;
    readonly cache: WorldChunkCache; readonly events: WorldEvent[]; readonly onFatal?: ((p: SimPlayer) => void) | undefined;
  }): void {
    const { p, safeR, stepDt, cache, events, onFatal } = opts;
    if (this.isProtectedFromHazard({ p, safeR, cache })) return;
    const dmg = this.clock.phase === "collapsed" ? Math.max(999, p.combat.maxHp) : Math.max(1, Math.round(STORM_DPS * stepDt));
    p.combat.hp = Math.max(0, p.combat.hp - dmg);
    events.push({ kind: "hit", x: p.x, y: p.y, value: dmg, targetId: p.id, actorId: "collapse-storm", fatal: p.combat.hp <= 0 });
    if (p.combat.hp <= 0) { clearPlayerCombatOnFatal(p); onFatal?.(p); }
  }

  private applyStormAndCollapseHazards(opts: {
    readonly dtSeconds: number; readonly players: Iterable<SimPlayer>;
    readonly cache: WorldChunkCache; readonly events: WorldEvent[]; readonly onFatal?: ((p: SimPlayer) => void) | undefined;
  }): void {
    if (isFloorCollapseDisabled(this.clock.floorNumber)) return;
    if (this.clock.phase !== "storm" && this.clock.phase !== "collapsed") return;
    this.stormDamageAcc += opts.dtSeconds;
    if (this.stormDamageAcc < 0.5) return;
    const stepDt = this.stormDamageAcc;
    this.stormDamageAcc = 0;
    const safeR = computeStormSafeRadius(this.clock.stormRemainingSec);
    for (const p of opts.players) this.applyPlayerHazardTick({ p, safeR, stepDt, cache: opts.cache, events: opts.events, onFatal: opts.onFatal });
  }

  step(opts: {
    readonly dtSeconds: number;
    readonly players: Iterable<SimPlayer>;
    readonly cache: WorldChunkCache;
    readonly events: WorldEvent[];
    readonly onFatal?: ((p: SimPlayer) => void) | undefined;
  }): void {
    const prevPhase = this.clock.phase;
    this.clock = stepFloorClock(this.clock, opts.dtSeconds).next;
    this.emitPhaseAnnouncement(prevPhase, opts.events);
    this.applyStormAndCollapseHazards(opts);
  }
}
