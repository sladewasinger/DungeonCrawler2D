/** Runtime WildlifeEntity definition, factory constructor, and re-exported archetype specs. */
import { ITEM_RAW_MEAT, type WildlifeKind } from "@dc2d/contracts";
import type { AiState, DangerTier, GoreSubstance } from "@dc2d/engine";
import type { ActorStatusTimers, ActorVitals, ActorWaterFlags } from "../combat/actorComponents.js";
import { CREATURE_SPECS, type CreatureArchetypeSpec } from "./creatureCatalog.js";
import { dangerTierStatScale } from "./loot/eliteScaling.js";

export { CREATURE_SPECS, ITEM_RAW_MEAT };
export type { CreatureArchetypeSpec, WildlifeKind };
export type SearchPhase = "move_to_clue" | "scan" | "search_area";

export const ST_IDLE: AiState = "idle";
export const ST_PATROL: AiState = "patrol";
export const ST_ALERT: AiState = "alert";
export const ST_INVESTIGATE: AiState = "investigate";
export const ST_CHASE: AiState = "chase";
export const ST_FLANK: AiState = "flank";
export const ST_CHARGE: AiState = "charge";
export const ST_AMBUSH: AiState = "ambush";
export const ST_FEED: AiState = "feed";
export const ST_RETURN: AiState = "return";
export const ST_DEAD: AiState = "dead";

export interface WildlifeEntity extends ActorVitals, ActorStatusTimers, ActorWaterFlags {
  readonly id: string;
  readonly kind: WildlifeKind;
  readonly substance: GoreSubstance;
  readonly homeX: number;
  readonly homeY: number;
  readonly homeRadius: number;
  readonly poiId: string | null;
  readonly packId: string | null;
  readonly packSlot: number;
  x: number;
  y: number;
  elevation: number;
  facingX: number;
  facingY: number;
  hitTimer: number;
  staggerTimer: number;
  stunnedTimer: number;
  bleedTickAcc: number;
  bleedDamagePerTick: number;
  burnDamagePerTick: number;
  poisonDamagePerTick: number;
  parried: boolean;
  telegraphTimer: number;
  windupDuration: number;
  strikeTimer: number;
  strikeDuration: number;
  readonly strikeHitIds: Set<string>;
  attackCooldown: number;
  aiState: AiState;
  corpse: boolean;
  corpseTimer: number;
  lastKnownX: number; lastKnownY: number;
  investigateTimer: number; suspicion: number; peekSide: number;
  hunger: number; feedTimer: number;
  chargeVx: number; chargeVy: number; chargeTimer: number; chargeRecoverTimer: number; chargeHitDealt: boolean;
  alertedTimer: number; patrolPhase: number;
  targetPlayerId: string | null; targetKind: "player" | "entity" | null;
  kbVx: number; kbVy: number;
  navPath: readonly { readonly x: number; readonly y: number }[];
  navGoalX: number; navGoalY: number; navTimer: number; navReachedGoal: boolean;
  unreachableTimer: number; provokedTimer: number;
  jumpZ: number; jumpVz: number; jumpStepped: boolean;
  patrolPauseTimer: number; patrolMoveTimer: number; patrolGoalX: number; patrolGoalY: number;
  vocalCooldown: number; howlTimer: number; howlDone: boolean;
  embeddedArrows: number; spottedPopTimer: number; peelTimer: number;
  bluffTimer: number; bluffCooldown: number; pounceUsed: boolean;
  goblinRetreatTimer: number; goblinRetreated: boolean; webShotCooldown: number;
  inWater: boolean; inDeepWater: boolean;
  huntedTargetId: string | null; huntedTargetKind: "player" | "entity" | null;
  losGraceTimer: number;
  lastSeenDirX: number; lastSeenDirY: number; lastSeenSpeed: number;
  searchPhase: SearchPhase; searchPhaseTimer: number; searchAnchorAngle: number;
  searchPointX: number; searchPointY: number;
  lastScentSeq: number; scentTrackTimer: number; scentHuntElapsed: number;
  investigateElapsed: number; passiveSniffCooldown: number;
  coldTrailSearchDone: boolean; searchStepCount: number;
  dangerTier: DangerTier; isElite: boolean; title: string | undefined; damageMult: number; speedMult: number;
}

export function createWildlifeEntity(opts: {
  readonly id: string; readonly kind: WildlifeKind; readonly x: number; readonly y: number;
  readonly elevation: number; readonly homeRadius: number; readonly poiId: string | null;
  readonly packId: string | null; readonly packSlot: number;
  readonly dangerTier?: DangerTier | undefined; readonly isElite?: boolean | undefined; readonly title?: string | undefined;
}): WildlifeEntity {
  const spec = CREATURE_SPECS[opts.kind];
  const dangerTier: DangerTier = opts.dangerTier ?? 1;
  const isElite = Boolean(opts.isElite);
  const scale = dangerTierStatScale(dangerTier, isElite);
  const scaledHp = Math.round(spec.hp * scale.hpMult);
  return {
    id: opts.id, kind: opts.kind, substance: spec.substance,
    homeX: opts.x, homeY: opts.y, homeRadius: opts.homeRadius, poiId: opts.poiId,
    packId: opts.packId, packSlot: opts.packSlot, x: opts.x, y: opts.y, elevation: opts.elevation,
    facingX: 0, facingY: 1, hp: scaledHp, maxHp: scaledHp, hitTimer: 0, staggerTimer: 0, stunnedTimer: 0,
    dangerTier, isElite, title: opts.title, damageMult: scale.dmgMult, speedMult: scale.speedMult,
    bleedTimer: 0, bleedTickAcc: 0, bleedDamagePerTick: 0, burnTimer: 0, burnTickAcc: 0, burnDamagePerTick: 0,
    poisonTimer: 0, poisonTickAcc: 0, poisonDamagePerTick: 0, poisonLocked: false, parried: false, telegraphTimer: 0, windupDuration: spec.windupSec,
    strikeTimer: 0, strikeDuration: 0.16, strikeHitIds: new Set<string>(), attackCooldown: 0.4,
    aiState: ST_PATROL, corpse: false, corpseTimer: 0, lastKnownX: opts.x, lastKnownY: opts.y,
    investigateTimer: 0, suspicion: 0, peekSide: opts.packSlot % 2 === 0 ? 1 : -1, hunger: 0.25, feedTimer: 0,
    chargeVx: 0, chargeVy: 0, chargeTimer: 0, chargeRecoverTimer: 0, chargeHitDealt: false, alertedTimer: 0,
    patrolPhase: opts.packSlot * 2.1, targetPlayerId: null, targetKind: null, kbVx: 0, kbVy: 0,
    navPath: [], navGoalX: opts.x, navGoalY: opts.y, navTimer: 0, navReachedGoal: true,
    unreachableTimer: 0, provokedTimer: 0, jumpZ: 0, jumpVz: 0, jumpStepped: false,
    patrolPauseTimer: 1.0 + (opts.packSlot % 3) * 0.9, patrolMoveTimer: 0, patrolGoalX: opts.x, patrolGoalY: opts.y,
    vocalCooldown: 0, howlTimer: 0, howlDone: false, embeddedArrows: 0, spottedPopTimer: 0, peelTimer: 0,
    bluffTimer: 0, bluffCooldown: 0, pounceUsed: false, goblinRetreatTimer: 0, goblinRetreated: false, webShotCooldown: 0, inWater: false, inDeepWater: false,
    huntedTargetId: null, huntedTargetKind: null, losGraceTimer: 0, lastSeenDirX: 0, lastSeenDirY: 0, lastSeenSpeed: 0,
    searchPhase: "move_to_clue", searchPhaseTimer: 0, searchAnchorAngle: 0, searchPointX: opts.x, searchPointY: opts.y,
    lastScentSeq: 0, scentTrackTimer: 0, scentHuntElapsed: 0, investigateElapsed: 0, passiveSniffCooldown: 0,
    coldTrailSearchDone: false, searchStepCount: 0,
  };
}
