/** Passive 4-track Crawler Masteries (Combat, Stealth, Harvesting, Exploration Lv 1..5). */
import type { MasteryDef, MasteryKind } from "@dc2d/contracts";

export const MAX_MASTERY_LEVEL = 5;

export const MASTERY_DEFS: readonly MasteryDef[] = [
  { kind: "combat", name: "Combat Mastery", maxLevel: MAX_MASTERY_LEVEL, bonusSummary: "+3% melee & bow damage per level above 1" },
  { kind: "stealth", name: "Stealth Mastery", maxLevel: MAX_MASTERY_LEVEL, bonusSummary: "-5% crouch noise & +10% backstab bonus per level above 1" },
  { kind: "harvesting", name: "Harvest Mastery", maxLevel: MAX_MASTERY_LEVEL, bonusSummary: "+10% tool power & +5% double-drop chance per level above 1" },
  { kind: "exploration", name: "Scout Mastery", maxLevel: MAX_MASTERY_LEVEL, bonusSummary: "+3% move speed & +2 Fog reveal radius per level above 1" },
];

export interface AggregatedMasteryBonuses {
  readonly damageMultBonus: number;
  readonly noiseMult: number;
  readonly backstabBonus: number;
  readonly harvestPowerMult: number;
  readonly doubleDropChance: number;
  readonly moveSpeedMult: number;
  readonly fogRadiusBonus: number;
}

const clampTier = (lv: number | undefined): number => Math.max(0, Math.min(MAX_MASTERY_LEVEL - 1, Math.floor(lv ?? 1) - 1));

export function computeMasteryBonuses(levels?: Partial<Record<MasteryKind, number>> | undefined): AggregatedMasteryBonuses {
  const combat = clampTier(levels?.combat);
  const stealth = clampTier(levels?.stealth);
  const harvesting = clampTier(levels?.harvesting);
  const exploration = clampTier(levels?.exploration);
  return {
    damageMultBonus: combat * 0.03,
    noiseMult: Math.max(0.75, 1 - stealth * 0.05),
    backstabBonus: stealth * 0.10,
    harvestPowerMult: harvesting * 0.10,
    doubleDropChance: harvesting * 0.05,
    moveSpeedMult: exploration * 0.03,
    fogRadiusBonus: exploration * 2,
  };
}
