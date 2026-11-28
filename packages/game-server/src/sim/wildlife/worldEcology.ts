/** Authoritative overworld wildlife spawner, POI guards, and ecology step coordinator. */
import { KIND_SLIME } from "@dc2d/contracts";
import {
  AI_TUNING, GroundKind, MELEE_FEEL_TUNING, STEALTH_TUNING, SpatialHashGrid, WorldChunkCache, computeDangerTier, getPoiGuardRoster,
  isInWorldSanctuary, sampleMacroBiome,
  type ChunkPoi, type DangerTier, type GoreStyle, type WeaponArchetype, type WorldEvent,
} from "@dc2d/engine";
import type { CombatPlayerRef } from "../combatActions.js";
import { applyPlayerOnHitPerks, computeGearStrikeOutcome, resolvePlayerGear } from "../combat/gearEffects.js";
import { isPlayerNearCampfire } from "../playerInventory.js";
import { hasSpiderCover, isScavengeLootId, type CombatPlayerCandidate, type EcologyFoodSource, type StrikePlayerFn } from "./creatureBehaviors.js";
import { CREATURE_SPECS, ST_DEAD, ST_INVESTIGATE, createWildlifeEntity, type WildlifeEntity, type WildlifeKind } from "./creatureSpecs.js";
import {
  UNAWARE_STATES, applyBackstabEvent, applyDamageToCreature, collectScavengeFoods, computeSectorStrike,
  findClearGuardSpot, isSectorTargetHit, serializeEntitySnapshot,
} from "./ecologyHelpers.js";
import { pruneDistantWildlife, runEcologyEntityLoop } from "./ecologyStepHelpers.js";
import { factionOfKind, isCreatureAggro, type CombatTarget } from "./factionTargeting.js";
import { buildChunkWildlifeSpawns, spawnScaledEnemyDrops } from "./loot/eliteScaling.js";
import { LootManager } from "./loot/lootManager.js";
import { ScentTrail } from "./tracking/scentTrail.js";
import { beginInvestigation } from "./tracking/searchTracking.js";
import { rallyWolfPack } from "./wolfPackAi.js";

type CreatureKillCb = (opts: { readonly killerId?: string | undefined; readonly kind: WildlifeKind; readonly dangerTier: DangerTier; readonly isElite: boolean; readonly x: number; readonly y: number }) => void;

export class WorldEcology {
  readonly list: WildlifeEntity[] = []; readonly entityGrid = new SpatialHashGrid<WildlifeEntity>(16); readonly loot: LootManager;
  onCreatureKilled?: CreatureKillCb | undefined;
  onBackstab?: ((attackerId: string) => void) | undefined;
  private readonly spawnedChunks = new Set<string>(); private readonly scent = new ScentTrail();
  private activePlayers: readonly CombatPlayerCandidate[] = []; private nextId = 1; private stepCount = 0;

  constructor(private readonly cache: WorldChunkCache) { this.loot = new LootManager(cache); }
  removePlayer(playerId: string): void { this.scent.removePlayer(playerId); }
  resetForFloor(): void { this.list.length = 0; this.spawnedChunks.clear(); this.entityGrid.clear(); }

  ensureAroundPlayers(players: readonly CombatPlayerCandidate[]): void {
    for (const p of players) {
      const pcx = Math.floor(p.x / 32);
      const pcy = Math.floor(p.y / 32);
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) this.spawnChunkIfNew(pcx + ox, pcy + oy);
      }
    }
  }

  private spawnChunkIfNew(cx: number, cy: number): void {
    const key = `${cx},${cy}`;
    if (this.spawnedChunks.has(key)) return;
    if (this.spawnedChunks.size >= 2048) {
      const oldest = this.spawnedChunks.values().next().value;
      if (oldest !== undefined) this.spawnedChunks.delete(oldest);
    }
    this.spawnedChunks.add(key);
    const chunk = this.cache.getChunk(cx, cy);
    for (const poi of chunk.pois) this.spawnPoiEncounter(poi);
    if (key !== "0,0") this.spawnChunkWildlife(cx, cy);
  }

  private spawnPoiGuards(poi: ChunkPoi, dangerTier: DangerTier): void {
    const guards = getPoiGuardRoster(poi.layout);
    const rx = Math.max(1.8, poi.radiusX - 1.2);
    const ry = Math.max(1.8, poi.radiusY - 1.0);
    const homeRadius = Math.max(8, Math.max(poi.radiusX, poi.radiusY) + 5);
    guards.forEach((kind, idx) => {
      const angle = (idx / guards.length) * Math.PI * 2;
      const ring = 0.55 + (idx % 2) * 0.35;
      const pos = findClearGuardSpot(this.cache, poi, { x: poi.centerX + Math.cos(angle) * rx * ring, y: poi.centerY + Math.sin(angle) * ry * ring });
      this.spawnEntity({ kind, x: pos.x, y: pos.y, dangerTier, homeRadius, poiId: poi.id, packId: poi.id, packSlot: idx + 1 });
    });
  }

  private spawnPoiEncounter(poi: ChunkPoi): void {
    this.loot.registerPoiChest(poi);
    const dangerTier = computeDangerTier(sampleMacroBiome(this.cache.worldSeed, poi.centerX, poi.centerY), poi.centerX, poi.centerY);
    if (poi.eliteKind) {
      const bossPos = findClearGuardSpot(this.cache, poi, { x: poi.centerX + 0.6, y: poi.centerY + 0.6 });
      this.spawnEntity({ kind: poi.eliteKind, x: bossPos.x, y: bossPos.y, dangerTier, isElite: true, title: poi.eliteTitle, homeRadius: Math.max(8, poi.radiusX + 5), poiId: poi.id, packId: poi.id, packSlot: 0 });
    }
    this.spawnPoiGuards(poi, dangerTier);
  }

  private isValidWildlifeSpawn(wx: number, wy: number): boolean {
    if (this.cache.zoneId !== "overworld" || isInWorldSanctuary(this.cache, wx, wy)) return false;
    const ground = this.cache.tileAt(Math.floor(wx), Math.floor(wy)).ground;
    return ground !== GroundKind.DeepWater && ground !== GroundKind.ShallowWater;
  }

  private pickSpawnKind(pick: WildlifeKind, wx: number, wy: number): WildlifeKind {
    return pick === "spider" && !hasSpiderCover(this.cache, wx, wy) ? "boar" : pick;
  }

  private spawnChunkWildlife(cx: number, cy: number): void {
    if (this.cache.zoneId !== "overworld") return;
    if (this.list.filter((e) => !e.corpse).length >= AI_TUNING.maxActiveWildlife) return;
    const plan = buildChunkWildlifeSpawns({ cache: this.cache, cx, cy, resolveKind: (r, wx, wy) => this.pickSpawnKind(r, wx, wy) });
    for (const s of plan) {
      if (this.isValidWildlifeSpawn(s.x, s.y)) this.spawnEntity(s);
    }
  }

  spawnEntity(opts: {
    readonly kind: WildlifeKind; readonly x: number; readonly y: number; readonly homeRadius: number;
    readonly poiId: string | null; readonly packId: string | null; readonly packSlot: number;
    readonly dangerTier?: DangerTier | undefined; readonly isElite?: boolean | undefined; readonly title?: string | undefined;
  }): WildlifeEntity {
    const elev = this.cache.tileAt(Math.floor(opts.x), Math.floor(opts.y)).elevation;
    const e = createWildlifeEntity({ id: `mob-${this.nextId++}`, elevation: elev, ...opts });
    this.list.push(e);
    return e;
  }

  private propagateHitAlerts(e: WildlifeEntity, silentFatal: boolean, events: WorldEvent[]): void {
    if (silentFatal) return;
    this.alertAllies(e);
    if (e.kind === "wolf") rallyWolfPack({ source: e, entities: this.list, events });
  }

  damageEntity(opts: {
    readonly entity: WildlifeEntity; readonly damage: number; readonly dirX: number; readonly dirY: number;
    readonly goreStyle: GoreStyle; readonly comboStep?: number | undefined; readonly sweepDir?: number | undefined;
    readonly actorId: string; readonly events: WorldEvent[]; readonly silentKill?: boolean;
    readonly players?: readonly CombatPlayerCandidate[] | undefined;
    readonly ignites?: boolean | undefined; readonly heavy?: boolean | undefined; readonly weaponArchetype?: WeaponArchetype | undefined;
    readonly hitstopSec?: number | undefined; readonly shakePx?: number | undefined; readonly knockbackMult?: number | undefined;
  }): boolean {
    const e = opts.entity;
    if (e.corpse || e.hp <= 0) return false;
    const { fatal } = applyDamageToCreature({ ...opts, list: this.list, players: opts.players ?? this.activePlayers });
    this.propagateHitAlerts(e, fatal && Boolean(opts.silentKill), opts.events);
    if (fatal) this.finalizeDeath(e, opts.actorId);
    return true;
  }

  private shouldIgnoreNoise(e: WildlifeEntity, sourceId: string | undefined): boolean {
    return e.corpse || e.hp <= 0 || e.id === sourceId || isCreatureAggro(e) || (e.provokedTimer > 0 && e.aiState !== ST_INVESTIGATE);
  }
  emitNoise(opts: { readonly x: number; readonly y: number; readonly radius: number; readonly sourceId?: string }): void {
    for (const e of this.list) {
      if (this.shouldIgnoreNoise(e, opts.sourceId) || !UNAWARE_STATES.has(e.aiState)) continue;
      if (Math.hypot(e.x - opts.x, e.y - opts.y) > opts.radius) continue;
      beginInvestigation({ cache: this.cache, e, x: opts.x, y: opts.y, durationSec: CREATURE_SPECS[e.kind].sensory.searchDurationSec + 0.5, minSuspicion: 0.45, preserveScentSeq: true });
    }
  }
  private isAllyMatch(source: WildlifeEntity, o: WildlifeEntity, myFaction: ReturnType<typeof factionOfKind>): boolean {
    if (o.corpse || o.id === source.id) return false;
    if ((source.packId && o.packId === source.packId) || (source.poiId && o.poiId === source.poiId)) return true;
    return factionOfKind(o.kind) === myFaction && Math.hypot(o.x - source.x, o.y - source.y) <= 9.0;
  }
  private alertAllies(source: WildlifeEntity): void {
    const myFaction = factionOfKind(source.kind);
    for (const o of this.list) {
      if (!this.isAllyMatch(source, o, myFaction)) continue;
      const newlyAlerted = Boolean(source.targetPlayerId) && o.targetPlayerId !== source.targetPlayerId;
      o.alertedTimer = 6.0; o.suspicion = 1.0; o.targetPlayerId = source.targetPlayerId; o.targetKind = source.targetKind;
      o.lastKnownX = source.lastKnownX; o.lastKnownY = source.lastKnownY; o.investigateTimer = Math.max(o.investigateTimer, 6.0);
      if (newlyAlerted) o.spottedPopTimer = STEALTH_TUNING.spottedPopDurationSec;
    }
  }

  private finalizeDeath(e: WildlifeEntity, killerId?: string): void {
    e.corpse = true; e.aiState = ST_DEAD; e.telegraphTimer = 0; e.strikeTimer = 0;
    e.targetPlayerId = null; e.targetKind = null; e.suspicion = 0;
    e.corpseTimer = e.kind === KIND_SLIME ? 0.35 : AI_TUNING.corpseDurationSec;
    spawnScaledEnemyDrops({ e, cache: this.cache, loot: this.loot });
    this.onCreatureKilled?.({ killerId, kind: e.kind, dangerTier: e.dangerTier, isElite: e.isElite, x: e.x, y: e.y });
    if (e.embeddedArrows > 0) {
      this.loot.spawnLoot({ itemId: "arrow", count: e.embeddedArrows, x: e.x, y: e.y, vx: 0.7, vy: -0.7, manualPickup: true, angle: 0.35 });
      e.embeddedArrows = 0;
    }
  }

  spawnRecoverableArrow(opts: { readonly x: number; readonly y: number; readonly angle?: number | undefined; readonly stuck?: boolean | undefined }): void {
    this.loot.spawnLoot({ itemId: "arrow", count: 1, x: opts.x, y: opts.y, vx: 0, vy: 0, manualPickup: true, angle: opts.angle, stuck: opts.stuck });
  }
  pickupManualLoot(p: CombatPlayerRef, lootId: string | undefined, ev: WorldEvent[]): boolean { return this.loot.pickupManualLoot(p, lootId, ev); }
  openChest(p: CombatPlayerRef, cid: string | undefined, ev: WorldEvent[]): string | null { return this.loot.openChest(p, cid, ev); }
  transferChest(p: CombatPlayerRef, req: Parameters<LootManager["transferChest"]>[1]): boolean { return this.loot.transferChest(p, req); }
  takeAllChest(p: CombatPlayerRef, cid: string, ev: WorldEvent[]): number { return this.loot.takeAllChest(p, cid, ev); }

  debugSpawnNearPlayer(player: { readonly x: number; readonly y: number; readonly facingX: number; readonly facingY: number }, kind: WildlifeKind, count = 1): void {
    const mag = Math.max(0.01, Math.hypot(player.facingX, player.facingY));
    const nx = player.facingX / mag; const ny = player.facingY / mag;
    const packId = count > 1 ? `dbg-${this.nextId}` : null;
    for (let i = 0; i < Math.min(10, Math.max(1, count)); i++) {
      const s = this.spawnEntity({ kind, x: player.x + nx * 4 + (i - (count - 1) * 0.5) * 1.1, y: player.y + ny * 4 + (i % 2) * 0.6, homeRadius: 16, poiId: null, packId, packSlot: i });
      s.facingX = -nx; s.facingY = -ny;
    }
  }

  hitSector(opts: {
    readonly attacker: CombatPlayerRef; readonly dir: { readonly x: number; readonly y: number };
    readonly damage: number; readonly range: number; readonly halfArcRad: number;
    readonly goreStyle: GoreStyle; readonly comboStep?: number | undefined; readonly sweepDir?: number | undefined;
    readonly backstabMult?: number | undefined; readonly armorCrushMult?: number | undefined;
    readonly ignites?: boolean | undefined; readonly heavy?: boolean | undefined; readonly weaponArchetype?: WeaponArchetype | undefined;
    readonly hitstopSec?: number | undefined; readonly shakePx?: number | undefined; readonly knockbackMult?: number | undefined;
    readonly hitTargetIds?: Set<string> | undefined; readonly impactCenter?: { readonly x: number; readonly y: number } | undefined;
    readonly slamAoeRadius?: number | undefined; readonly events: WorldEvent[];
  }): void {
    const gear = resolvePlayerGear(opts.attacker);
    const effectiveBs = (opts.backstabMult ?? STEALTH_TUNING.backstabDamageMult) + gear.backstabBonus;
    for (const e of this.list) {
      if (!isSectorTargetHit({ cache: this.cache, e, ...opts })) continue;
      opts.hitTargetIds?.add(e.id);
      const { damage: baseHit, sneakHit } = computeSectorStrike(opts.attacker, e, { baseDmg: opts.damage, backstabMult: effectiveBs, armorCrushMult: opts.armorCrushMult });
      const res = computeGearStrikeOutcome({ baseHit, sneakHit, gear, baseHitstop: opts.hitstopSec, baseShake: opts.shakePx, backstabHitstop: MELEE_FEEL_TUNING.backstabHitstopSec, backstabShake: MELEE_FEEL_TUNING.backstabShakePx });
      applyBackstabEvent({ e, attackerId: opts.attacker.id, damage: res.damage, sneakHit, events: opts.events });
      if (sneakHit) this.onBackstab?.(opts.attacker.id);
      this.damageEntity({ ...opts, entity: e, damage: res.damage, dirX: opts.dir.x, dirY: opts.dir.y, actorId: opts.attacker.id, silentKill: sneakHit, hitstopSec: res.hitstopSec, shakePx: res.shakePx });
      applyPlayerOnHitPerks({ attacker: opts.attacker, gear, target: e, damageDealt: res.damage, events: opts.events });
    }
  }

  private consumeFoodSource(food: EcologyFoodSource): void {
    if (food.lootId) {
      const idx = this.loot.groundLoot.findIndex((g) => g.id === food.lootId);
      if (idx >= 0) this.loot.groundLoot.splice(idx, 1);
      return;
    }
    const ent = food.entityId ? this.list.find((m) => m.id === food.entityId) : undefined;
    if (ent) ent.corpseTimer = Math.min(ent.corpseTimer, 0.2);
  }

  private resolveEntityHit(opts: {
    readonly att: WildlifeEntity; readonly target: CombatTarget; readonly events: WorldEvent[]; readonly onPlayerStrike: StrikePlayerFn;
  }): void {
    const { att, target, events, onPlayerStrike } = opts;
    if (target.targetKind === "entity" && target.entityRef) {
      const spec = CREATURE_SPECS[att.kind];
      const mag = Math.max(0.01, Math.hypot(target.x - att.x, target.y - att.y));
      this.damageEntity({
        entity: target.entityRef, damage: Math.round(spec.damage * att.damageMult), dirX: (target.x - att.x) / mag,
        dirY: (target.y - att.y) / mag, goreStyle: spec.goreStyle, actorId: att.id, events,
      });
      return;
    }
    onPlayerStrike(att, target);
  }

  step(opts: {
    readonly dt: number; readonly timeSec: number; readonly dayPhase: number;
    readonly players: readonly (CombatPlayerRef & { readonly moving: boolean })[]; readonly events: WorldEvent[];
    readonly onStrike: StrikePlayerFn; readonly spawnWeb?: ((spider: WildlifeEntity, target: CombatTarget) => void) | undefined;
  }): void {
    this.activePlayers = opts.players;
    this.stepCount += 1;
    pruneDistantWildlife(this.list, this.spawnedChunks, opts.players);
    this.ensureAroundPlayers(opts.players);
    this.entityGrid.clear();
    this.entityGrid.insertAll(this.list);
    this.scent.step(opts.dt);
    this.scent.samplePlayers(opts.players.map((p) => ({
      id: p.id, x: p.x, y: p.y, elevation: p.elevation, moving: p.moving,
      crouching: p.crouching, sprinting: p.sprinting, inWater: p.inWater, inDeepWater: p.inDeepWater,
      bleedTimer: p.combat.bleedTimer, nearCampfire: isPlayerNearCampfire(this.cache, p),
    })), this.cache);
    const foods = collectScavengeFoods(this.list, this.loot.groundLoot, isScavengeLootId);
    runEcologyEntityLoop({
      cache: this.cache, list: this.list, players: opts.players, foods, scent: this.scent, events: opts.events,
      stepCount: this.stepCount, timeSec: opts.timeSec, dayPhase: opts.dayPhase, dt: opts.dt,
      onConsumeFood: (food) => this.consumeFoodSource(food),
      onStrike: (att, target) => this.resolveEntityHit({ att, target, events: opts.events, onPlayerStrike: opts.onStrike }),
      onBurnKill: (ent) => this.finalizeDeath(ent), spawnWeb: opts.spawnWeb,
    });
    this.loot.step(opts.players, opts.events, opts.dt);
  }
  snapshots(redactUnopened = false) { return { entities: this.list.map(serializeEntitySnapshot), ...this.loot.snapshot(redactUnopened) }; }
}
