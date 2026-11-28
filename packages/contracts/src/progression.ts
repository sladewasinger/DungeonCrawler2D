/** Progression, Mastery, Perk, Boss, and DCC Floor Collapse Countdown contracts. */

export const MASTERY_KINDS = ["combat", "stealth", "harvesting", "exploration"] as const;
export type MasteryKind = (typeof MASTERY_KINDS)[number];

export const COLLAPSE_PHASES = ["active", "warning", "storm", "collapsed"] as const;
export type CollapsePhase = (typeof COLLAPSE_PHASES)[number];

export interface PerkModifierSpec {
  readonly damageMultBonus?: number | undefined;
  readonly defenseBonus?: number | undefined;
  readonly maxHpBonus?: number | undefined;
  readonly maxStaminaBonus?: number | undefined;
  readonly staminaRegenBonus?: number | undefined;
  readonly moveSpeedMult?: number | undefined;
  readonly critChanceBonus?: number | undefined;
  readonly critMultBonus?: number | undefined;
  readonly stealthVisMult?: number | undefined;
  readonly backstabBonus?: number | undefined;
  readonly burnDamageBonus?: number | undefined;
  readonly bleedDamageBonus?: number | undefined;
  readonly lifestealBonus?: number | undefined;
  readonly harvestPowerMult?: number | undefined;
  readonly extraLootChance?: number | undefined;
  readonly xpMultBonus?: number | undefined;
  readonly fogRadiusBonus?: number | undefined;
  readonly potionHealMult?: number | undefined;
}

export interface PerkDef {
  readonly id: string;
  readonly name: string;
  readonly category: "combat" | "stealth" | "survival" | "scavenger";
  readonly description: string;
  readonly modifiers: PerkModifierSpec;
}

export interface MasteryDef {
  readonly kind: MasteryKind;
  readonly name: string;
  readonly maxLevel: number;
  readonly bonusSummary: string;
}

export interface BossPhaseAttackSpec {
  readonly id: string;
  readonly name: string;
  readonly windupSec: number;
  readonly cooldownSec: number;
  readonly damageMult: number;
  readonly rangeTiles: number;
  readonly shockwaveRadius?: number | undefined;
}

export interface BossSpec {
  readonly kind: "warden-boss";
  readonly name: string;
  readonly baseHp: number;
  readonly hpPerFloor: number;
  readonly speed: number;
  readonly baseDamage: number;
  readonly hudRadiusTiles: number;
  readonly phase2ThresholdRatio: number;
  readonly phase2CooldownMult: number;
  readonly phase2SummonCount: number;
  readonly attacks: readonly BossPhaseAttackSpec[];
}
