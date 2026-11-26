/** Catalog of 20 non-stackable DCC Crawler Perk Draft choices and pure stat aggregator [REQ-P10-02]. */
import type { PerkDef, PerkModifierSpec } from "@dc2d/contracts";

const CAT_C = "combat" as const;
const CAT_ST = "stealth" as const;
const CAT_SV = "survival" as const;
const CAT_SC = "scavenger" as const;

export const PERK_CATALOG: readonly PerkDef[] = [
  { id: "bloodletter", name: "Bloodletter", category: CAT_C, description: "Melee strikes carve deep wounds (+3 bleed dmg, +6% melee damage).", modifiers: { bleedDamageBonus: 3, damageMultBonus: 0.06 } },
  { id: "crit-mastery", name: "Crit Mastery", category: CAT_C, description: "Sharpened precision grants +10% crit chance and +0.35x crit multiplier.", modifiers: { critChanceBonus: 0.10, critMultBonus: 0.35 } },
  { id: "pyromaniac", name: "Pyromaniac", category: CAT_C, description: "Seared strikes ignite foes longer (+4 burn dmg, +5% damage).", modifiers: { burnDamageBonus: 4, damageMultBonus: 0.05 } },
  { id: "ironclad-hide", name: "Ironclad Hide", category: CAT_SV, description: "Hardened skin adds +3 flat Defense and +15 Max HP.", modifiers: { defenseBonus: 3, maxHpBonus: 15 } },
  { id: "second-wind", name: "Second Wind", category: CAT_SV, description: "Relentless grit restores +2.5 Stamina/s and +20 Max Stamina.", modifiers: { staminaRegenBonus: 2.5, maxStaminaBonus: 20 } },
  { id: "iron-lungs", name: "Iron Lungs", category: CAT_SV, description: "Endurance conditioning grants +30 Max Stamina and +8% movement speed.", modifiers: { maxStaminaBonus: 30, moveSpeedMult: 0.08 } },
  { id: "shadow-step", name: "Shadow Step", category: CAT_ST, description: "Cushioned treads reduce visibility by 18% and boost speed +6%.", modifiers: { stealthVisMult: -0.18, moveSpeedMult: 0.06 } },
  { id: "throat-seeker", name: "Throat Seeker", category: CAT_ST, description: "Ambush blows deal +0.45x backstab multiplier and +5% crit.", modifiers: { backstabBonus: 0.45, critChanceBonus: 0.05 } },
  { id: "pack-mule", name: "Pack Mule", category: CAT_SC, description: "Field-rigged straps boost +25 Max HP and +15 Max Stamina under load.", modifiers: { maxHpBonus: 25, maxStaminaBonus: 15 } },
  { id: "scavengers-eye", name: "Scavenger's Eye", category: CAT_SC, description: "Sharp eyes spot +15% bonus drops and +15% harvest tool power.", modifiers: { extraLootChance: 0.15, harvestPowerMult: 0.15 } },
  { id: "vampiric-edge", name: "Vampiric Edge", category: CAT_C, description: "Siphon +6% lifesteal on melee hits and +8% weapon damage.", modifiers: { lifestealBonus: 0.06, damageMultBonus: 0.08 } },
  { id: "heavy-hand", name: "Heavy Hand", category: CAT_C, description: "Brutal follow-through increases all weapon damage by +14%.", modifiers: { damageMultBonus: 0.14 } },
  { id: "apothecaries-touch", name: "Apothecary's Touch", category: CAT_SV, description: "Salves, foods, and potions restore +30% additional health.", modifiers: { potionHealMult: 0.30 } },
  { id: "pathfinder", name: "Pathfinder", category: CAT_SC, description: "Trailblazer stride adds +10% movement speed and +4 Fog reveal tiles.", modifiers: { moveSpeedMult: 0.10, fogRadiusBonus: 4 } },
  { id: "quick-learner", name: "Quick Learner", category: CAT_SC, description: "Heightened dungeon instincts earn +20% bonus Crawler XP.", modifiers: { xpMultBonus: 0.20 } },
  { id: "ghost-in-brush", name: "Ghost in Brush", category: CAT_ST, description: "Deep concealment lowers stealth exposure by 22% with +0.25x backstab.", modifiers: { stealthVisMult: -0.22, backstabBonus: 0.25 } },
  { id: "fortress-stance", name: "Fortress Stance", category: CAT_SV, description: "Bulwark training adds +5 Defense and +10 Max HP.", modifiers: { defenseBonus: 5, maxHpBonus: 10 } },
  { id: "keen-prospecting", name: "Keen Prospecting", category: CAT_SC, description: "Precision strikes boost harvest power +25% and extra drops +10%.", modifiers: { harvestPowerMult: 0.25, extraLootChance: 0.10 } },
  { id: "berserker-pulse", name: "Berserker Pulse", category: CAT_C, description: "Reckless momentum grants +10% weapon damage and +1.5 Stamina/s.", modifiers: { damageMultBonus: 0.10, staminaRegenBonus: 1.5 } },
  { id: "titan-vitality", name: "Titan Vitality", category: CAT_SV, description: "Deep resilience fortifies +35 Max HP and +2 Defense.", modifiers: { maxHpBonus: 35, defenseBonus: 2 } },
];

const PERK_MAP = new Map<string, PerkDef>(PERK_CATALOG.map((p) => [p.id, p]));

export function getPerkDef(perkId: string): PerkDef | undefined {
  return PERK_MAP.get(perkId);
}

const MOD_KEYS: readonly (keyof PerkModifierSpec)[] = [
  "damageMultBonus", "defenseBonus", "maxHpBonus", "maxStaminaBonus", "staminaRegenBonus",
  "moveSpeedMult", "critChanceBonus", "critMultBonus", "stealthVisMult", "backstabBonus",
  "burnDamageBonus", "bleedDamageBonus", "lifestealBonus", "harvestPowerMult",
  "extraLootChance", "xpMultBonus", "fogRadiusBonus", "potionHealMult",
];

export function aggregatePerkModifiers(chosenPerkIds: readonly string[]): Required<PerkModifierSpec> {
  const out = Object.fromEntries(MOD_KEYS.map((k) => [k, 0])) as Record<keyof PerkModifierSpec, number>;
  const seen = new Set<string>();
  for (const id of chosenPerkIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const mod = PERK_MAP.get(id)?.modifiers;
    if (!mod) continue;
    for (const k of MOD_KEYS) out[k] += mod[k] ?? 0;
  }
  return out;
}
