/** Extracted combat movement multipliers, active swing pass dispatch, and input buffer helpers. */
import { aggregatePerkModifiers, computeMasteryBonuses, getItemDef, isBowItem, resolveItemInstance } from "@dc2d/content";
import {
  BOW_MAX_CHARGE_SEC, COMBAT_TUNING, MELEE_FEEL_TUNING, PARRY_STAGGER_SEC, STEALTH_TUNING, SURVIVAL_BUFF_TUNING, WorldChunkCache,
  clamp, computeCharacterMoveMultiplier, evaluateBowShot, isInSanctuary, isInWorldSanctuary, isSharpWeapon,
  masteryLevelMap, playerFootSegment, resolveMovement, resolveWeaponArchetype,
  type GoreStyle, type SlotItem, type WorldEvent,
} from "@dc2d/engine";
import { applyIncomingPlayerHit, resolveMeleeHits, type CombatPlayerRef } from "../combatActions.js";
import type { SimEntity } from "../dummySim.js";
import type { ResourceHarvester } from "../survival/resourceHarvester.js";
import type { WorldWebNetwork } from "../webs/webNetwork.js";
import { tryCutOrIgniteCocoon } from "../webs/webCocoon.js";
import { CREATURE_SPECS, type WildlifeEntity } from "../wildlife/creatureSpecs.js";
import { createArrowProjectile, type SimProjectile } from "../wildlife/projectileSim.js";
import type { WorldEcology } from "../wildlife/worldEcology.js";
import { applyThornsToCreature, resolvePlayerGear, rollCritDamage } from "./gearEffects.js";
import { buildPendingSwing, computeSwingNoiseRadius, type PendingMeleeSwing } from "./meleeTimeline.js";

const DEFAULT_MELEE_STATS = { cost: 8, damage: 10, range: 1.5, halfArc: 0.75, gore: "splatter" as GoreStyle };

export function isBowItemId(heldId: string | null): boolean {
  return isBowItem(heldId);
}

function extractHeldInfo(held: string | SlotItem | null): { readonly itemId: string | null; readonly prefixId?: string | undefined; readonly upgradeLevel?: number | undefined } {
  if (typeof held === "string") return { itemId: held };
  return held ? { itemId: held.itemId, prefixId: held.prefixId, upgradeLevel: held.upgradeLevel } : { itemId: null };
}

function buildDefMeleeStats(
  def: NonNullable<ReturnType<typeof getItemDef>>,
  prefixId: string | undefined,
  opts: { readonly archetype: ReturnType<typeof resolveWeaponArchetype>; readonly upgradeLevel?: number | undefined },
) {
  const res = resolveItemInstance(def.id, prefixId);
  const lv = Math.max(0, Math.min(3, Math.floor(opts.upgradeLevel ?? 0)));
  const scaledDmg = res.damage > 0 ? Math.round(res.damage * (1 + lv * 0.15)) : DEFAULT_MELEE_STATS.damage;
  return {
    archetype: opts.archetype,
    cost: res.staminaCost || DEFAULT_MELEE_STATS.cost,
    damage: scaledDmg,
    range: def.range || DEFAULT_MELEE_STATS.range,
    halfArc: (def.arcRad || 1.5) * 0.5,
    gore: def.goreStyle || DEFAULT_MELEE_STATS.gore,
    harvestPower: def.harvestPower,
  };
}

function meleeStatsFor(held: string | SlotItem | null) {
  const { itemId, prefixId, upgradeLevel } = extractHeldInfo(held);
  const def = itemId ? getItemDef(itemId) : undefined;
  const archetype = resolveWeaponArchetype(itemId, def?.weaponArchetype);
  return def ? buildDefMeleeStats(def, prefixId, { archetype, upgradeLevel }) : { ...DEFAULT_MELEE_STATS, archetype };
}

function resolveServerSwingState(p: CombatPlayerRef) {
  const sw = p.combat.pendingSwing;
  const swingProgress = sw ? sw.elapsedSec / Math.max(0.01, sw.durationSec) : (p.combat.swingTimer > 0 ? 1 : 0);
  return {
    swingProgress,
    swingWindupEnd: sw?.spec.windupEnd ?? 0,
    swingWeightTier: sw?.spec.weightTier ?? ("medium" as const),
  };
}

export function computePlayerMoveMultiplier(p: CombatPlayerRef): number {
  const gear = resolvePlayerGear(p);
  const swiftBonus = p.combat.buffTimer > 0 && p.combat.buffKind === "swiftness" ? 0.22 : 0;
  return computeCharacterMoveMultiplier({
    dodging: p.combat.dodgeTimer > 0,
    ...resolveServerSwingState(p),
    blocking: Boolean(p.combat.blocking),
    bowCharge: p.combat.bowCharge,
    inWater: Boolean(p.inWater),
    inDeepWater: Boolean(p.inDeepWater),
    stamina: p.combat.stamina,
    crouching: Boolean(p.crouching),
    webStick: p.combat.webStick,
    cocoonProgress: p.combat.cocoonProgress,
    gearAndBuffSpeedMult: 1 + gear.moveSpeedMult + swiftBonus,
  });
}

function buildGearCombatExtras(p: CombatPlayerRef) {
  const c = p.combat;
  const gear = resolvePlayerGear(p);
  const swiftBonus = c.buffTimer > 0 && c.buffKind === "swiftness" ? 0.22 : 0;
  const totalSpeed = gear.moveSpeedMult + swiftBonus;
  return {
    ...(c.godMode ? { godMode: true } : {}),
    ...(totalSpeed !== 0 ? { moveSpeedMult: Number((1 + totalSpeed).toFixed(2)) } : {}),
    ...(gear.glowRadiusBonus > 0 ? { glowRadiusBonus: gear.glowRadiusBonus } : {}),
    ...(c.buffTimer > 0 && c.buffKind ? { shrineBuff: { kind: c.buffKind, remainingSec: Math.ceil(c.buffTimer) } } : {}),
  };
}

export function buildPlayerCombatExtras(p: CombatPlayerRef, cache?: WorldChunkCache) {
  const c = p.combat;
  return {
    hp: c.hp, maxHp: c.maxHp, stamina: Math.round(c.stamina), maxStamina: c.maxStamina, comboStep: c.comboStep,
    swingProgress: c.swingTimer > 0 ? Math.min(1, 1 - c.swingTimer / c.swingDuration) : 0,
    heavyCharge: c.heavyCharge, bowCharge: Math.min(1, c.bowCharge / BOW_MAX_CHARGE_SEC),
    blocking: c.blocking, dodging: c.dodgeTimer > 0, invulnTimer: c.invulnTimer, staggerTimer: c.staggerTimer,
    bleedTimer: c.bleedTimer, burnTimer: c.burnTimer, poisonTimer: c.poisonTimer, poisonLocked: c.poisonLocked,
    webSlowTimer: c.webSlowTimer, webStick: Number(c.webStick.toFixed(2)), cocoonProgress: Number(c.cocoonProgress.toFixed(2)),
    hitTimer: c.hitTimer, respawnTimer: c.respawnTimer,
    wellFedTimer: c.wellFedTimer, invigoratedTimer: c.invigoratedTimer, restedTimer: c.restedTimer, hotTimer: c.hotTimer,
    hearthWarmProgress: clamp(c.hearthWarmSec / SURVIVAL_BUFF_TUNING.restedChargeSec, 0, 1),
    inSanctuary: cache ? isInWorldSanctuary(cache, p.x, p.y) : isInSanctuary(p.x, p.y), ...buildGearCombatExtras(p),
  };
}

export function startTrackedMeleeSwing(opts: {
  readonly p: CombatPlayerRef & { attackFlashTimer?: number };
  readonly heldId: string | null;
  readonly events: WorldEvent[];
}): boolean {
  const { p, heldId, events } = opts;
  const c = p.combat;
  if (c.swingTimer > 0 || c.dodgeTimer > 0 || c.actionCooldown > 0 || c.pendingSwing) return false;
  const stats = meleeStatsFor(p.inventory.slots[p.selectedHotbar] ?? heldId);
  const sw = buildPendingSwing({ state: c, heldId, archetype: stats.archetype, stats, aim: { x: p.aimX, y: p.aimY }, shieldPoke: c.blocking && stats.archetype === "spear" });
  if (!sw) return false;
  p.attackFlashTimer = STEALTH_TUNING.attackFlashSec;
  events.push({ kind: "swing", x: p.x, y: p.y, dirX: p.aimX, dirY: p.aimY, actorId: p.id, comboStep: c.comboStep, weaponArchetype: stats.archetype, sweepDir: sw.spec.sweepDir });
  return true;
}

function maybeEmitSlamImpact(opts: {
  readonly p: CombatPlayerRef; readonly sw: PendingMeleeSwing;
  readonly impactCenter: { readonly x: number; readonly y: number } | undefined; readonly events: WorldEvent[];
}): void {
  const { p, sw, impactCenter, events } = opts;
  if (sw.spec.motion !== "overheadSlam" || sw.slamEmitted || !impactCenter) return;
  sw.slamEmitted = true;
  events.push({
    kind: "slamImpact", x: impactCenter.x, y: impactCenter.y, dirX: sw.aimX, dirY: sw.aimY,
    actorId: p.id, weaponArchetype: sw.archetype, shakePx: sw.spec.shakePx, hitstopSec: sw.spec.hitstopSec,
  });
}

export function clearSwingOnCancel(p: CombatPlayerRef): void {
  const c = p.combat;
  c.pendingSwing = null; c.swingTimer = 0;
  c.heavyCharge = 0; c.actionCooldown = 0; c.bufferedAction = null;
}

export function clearSwingOnStagger(p: CombatPlayerRef): void {
  p.combat.bowCharge = 0; p.combat.pendingSwing = null; p.combat.heavyCharge = 0;
}

function buildSwingPayload(sw: PendingMeleeSwing, impactCenter: { readonly x: number; readonly y: number } | undefined, events: WorldEvent[]) {
  const heavy = sw.isHeavy;
  return {
    rawDamage: Math.round(sw.baseDamage * (heavy ? MELEE_FEEL_TUNING.heavyDamageMult : 1)),
    knockbackMult: sw.spec.knockbackMult * (heavy ? MELEE_FEEL_TUNING.heavyKnockbackMult : 1),
    shared: {
      range: sw.range, halfArcRad: sw.halfArcRad, goreStyle: sw.goreStyle, comboStep: sw.stepIndex,
      sweepDir: sw.spec.sweepDir, ignites: sw.spec.ignites, heavy, weaponArchetype: sw.archetype,
      hitstopSec: sw.spec.hitstopSec * (heavy ? 1.25 : 1),
      shakePx: heavy ? Math.max(sw.spec.shakePx, 3.0) : sw.spec.shakePx,
      hitTargetIds: sw.hitTargetIds, impactCenter, slamAoeRadius: sw.spec.slamAoeRadius, events,
    },
  };
}

export function runSwingActivePass(opts: {
  readonly cache: WorldChunkCache; readonly p: CombatPlayerRef; readonly players: Map<string, CombatPlayerRef>;
  readonly dummies: readonly SimEntity[]; readonly ecology: WorldEcology; readonly harvester: ResourceHarvester;
  readonly webs?: WorldWebNetwork | undefined; readonly sw: PendingMeleeSwing; readonly timeSec: number; readonly events: WorldEvent[];
}): void {
  const { cache, p, players, dummies, ecology, harvester, webs, sw, timeSec, events } = opts;
  const impactCenter = sw.spec.slamAoeRadius ? { x: p.x + sw.aimX * sw.range * 0.72, y: p.y + sw.aimY * sw.range * 0.72 } : undefined;
  maybeEmitSlamImpact({ p, sw, impactCenter, events });
  const { rawDamage, knockbackMult, shared } = buildSwingPayload(sw, impactCenter, events);
  resolveMeleeHits({ cache, attacker: p, players: players.values(), dummies, rawDamage, ...shared, webs });
  ecology.hitSector({
    attacker: p, dir: { x: sw.aimX, y: sw.aimY }, damage: rawDamage, backstabMult: sw.moveset.backstabMult,
    armorCrushMult: sw.spec.armorCrushMult, knockbackMult, ...shared,
  });
  if (webs) {
    const sharp = isSharpWeapon(sw.archetype);
    webs.slashOrBurnAt({ origin: p, dir: { x: sw.aimX, y: sw.aimY }, range: sw.range, halfArcRad: sw.halfArcRad, sharp, ignites: Boolean(sw.spec.ignites), events });
    tryCutOrIgniteCocoon({ target: p, sharp, ignites: Boolean(sw.spec.ignites), damage: rawDamage, actorId: p.id, events, webs });
  }
  if (!sw.noiseEmitted) {
    sw.noiseEmitted = true;
    ecology.emitNoise({ x: p.x, y: p.y, radius: computeSwingNoiseRadius(p.crouching), sourceId: p.id });
  }
  if (sw.harvested) return;
  sw.harvested = true;
  const harvBonus = (aggregatePerkModifiers(p.progression?.chosenPerks ?? []).harvestPowerMult ?? 0)
    + computeMasteryBonuses(masteryLevelMap(p.progression)).harvestPowerMult;
  harvester.hitHarvestableInSector({
    cache, loot: ecology.loot, attacker: p, range: sw.range, halfArcRad: sw.halfArcRad,
    toolKind: sw.moveset.harvestKind, toolPower: Math.round(sw.harvestPower * (1 + harvBonus)), timeSec, events,
  });
}

export function applyCreatureStrikeToPlayer(opts: {
  readonly hitPlayer: CombatPlayerRef | undefined; readonly entity: WildlifeEntity; readonly cache?: WorldChunkCache | undefined; readonly events: WorldEvent[];
}): void {
  if (!opts.hitPlayer) return;
  const spec = CREATURE_SPECS[opts.entity.kind];
  applyIncomingPlayerHit({
    cache: opts.cache, target: opts.hitPlayer, attackerOrigin: opts.entity, attackerId: opts.entity.id, rawDamage: Math.round(spec.damage * opts.entity.damageMult),
    goreStyle: spec.goreStyle, attackerIsPlayer: false, events: opts.events, appliesPoison: opts.entity.kind === "spider",
    shakePx: opts.entity.kind === "golem" || opts.entity.kind === "warden-boss" ? 3.5 : undefined,
    onParry: () => {
      opts.entity.staggerTimer = PARRY_STAGGER_SEC;
      opts.entity.parried = true;
      opts.entity.telegraphTimer = 0;
      opts.entity.strikeTimer = 0;
    },
  });
  applyThornsToCreature({ targetPlayer: opts.hitPlayer, attacker: opts.entity, events: opts.events });
}

function resolveArrowStats(opts: { readonly resolved: ReturnType<typeof resolveItemInstance> | undefined; readonly gear: ReturnType<typeof resolvePlayerGear>; readonly shotDamageMult: number }) {
  const baseDamage = opts.resolved?.damage || 22;
  const { damage } = rollCritDamage(Math.round(baseDamage * opts.shotDamageMult), opts.gear);
  const element = opts.gear.burnDamage > 0 ? "fire" : opts.gear.poisonDamage > 0 ? "poison" : "none";
  return { damage, element, staminaCost: opts.resolved?.staminaCost || 10 } as const;
}

export function spawnChargedBowArrow(opts: {
  readonly p: CombatPlayerRef & { attackFlashTimer?: number }; readonly chargeSec: number;
  readonly projId: string; readonly projectiles: SimProjectile[];
  readonly ecology: WorldEcology; readonly events: WorldEvent[];
}): void {
  const { p, chargeSec, projId, projectiles, ecology, events } = opts;
  const heldSlot = p.inventory.slots[p.selectedHotbar];
  const resolved = heldSlot ? resolveItemInstance(heldSlot.itemId, heldSlot.prefixId) : undefined;
  const shot = evaluateBowShot(chargeSec);
  const gear = resolvePlayerGear(p);
  const { damage, element, staminaCost } = resolveArrowStats({ resolved, gear, shotDamageMult: shot.damageMult });
  if (!p.combat.godMode) p.combat.stamina = Math.max(0, p.combat.stamina - staminaCost);
  p.combat.actionCooldown = 0.25;
  p.attackFlashTimer = STEALTH_TUNING.attackFlashSec;
  projectiles.push(createArrowProjectile({
    id: projId, p, speed: shot.speedTilesPerSec, charge: shot.ratio, damage,
    perks: { element, lifestealRatio: gear.lifestealRatio, burnDamage: gear.burnDamage, poisonDamage: gear.poisonDamage, bleedDamage: gear.bleedDamage },
  }));
  events.push({ kind: "arrowFire", x: p.x, y: p.y, dirX: p.aimX, dirY: p.aimY, actorId: p.id, value: shot.ratio });
  ecology.emitNoise({ x: p.x, y: p.y, radius: p.crouching ? 3.2 : STEALTH_TUNING.combatNoiseRadiusTiles, sourceId: p.id });
}

export function stepStationaryPlayerTurn(opts: {
  readonly cache: WorldChunkCache; readonly p: {
    x: number; y: number; readonly elevation: number; readonly jumpZ: number;
    readonly facingX: number; readonly facingY: number; readonly aimX: number; readonly aimY: number;
    readonly heldItem?: string | null | undefined; readonly bowCharge: number; readonly heavyCharge: number;
  };
}): void {
  const { p } = opts;
  if (p.jumpZ > 0.02) return;
  const seg = playerFootSegment(p);
  const res = resolveMovement({
    cache: opts.cache, x: p.x, y: p.y, dx: 0, dy: 0,
    radius: COMBAT_TUNING.movement.collisionRadiusTiles,
    footSegX: seg.segX, footSegY: seg.segY, elevation: p.elevation, airborne: false, jumpZ: 0,
  });
  p.x = res.x; p.y = res.y;
}
