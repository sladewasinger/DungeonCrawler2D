/** Unit tests for Crawler XP, Milestone 1-of-3 Perk Drafts, and Passive Masteries [REQ-P10-01][REQ-P10-04]. */
import { describe, expect, it } from "vitest";
import { MAX_MASTERY_LEVEL, PERK_CATALOG, computeMasteryBonuses } from "@dc2d/content";
import { computePlayerGearStats, type GearPieceStats } from "../inventory/gearStats.js";
import type { ArmorEquipment } from "../inventory/slotModel.js";
import {
  MILESTONE_DRAFT_LEVELS, applyPerkChoice, createDefaultProgression,
  grantCrawlerXp, grantMasteryXp, xpForNextLevel,
} from "./xpRules.js";

const EMPTY_ARMOR: ArmorEquipment = { head: null, chest: null, legs: null, feet: null, offhand: null };
const ZERO_PIECE: GearPieceStats = {
  defense: 0, damage: 0, staminaCost: 0, critChance: 0, critMult: 0,
  maxHpBonus: 0, maxStaminaBonus: 0, staminaRegenBonus: 0, moveSpeedMult: 0,
  stealthVisMult: 0, backstabBonus: 0, bowDrawSpeedMult: 0, perks: [],
};

describe("Crawler XP, Milestone Perks, and Masteries [REQ-P10-01][REQ-P10-04]", () => {
  it("levels up cleanly across thresholds and triggers 1-of-3 milestone drafts", () => {
    let state = createDefaultProgression();
    expect(state.level).toBe(1);
    expect(MILESTONE_DRAFT_LEVELS).toContain(2);
    const res = grantCrawlerXp({ state, amount: xpForNextLevel(1) + 5, worldSeed: 1337 });
    expect(res.leveledUp).toBe(true);
    expect(res.next.level).toBe(2);
    expect(res.next.pendingDraftChoices?.length).toBe(3);

    const pickId = res.next.pendingDraftChoices?.[0] ?? PERK_CATALOG[0]?.id ?? "iron-skin";
    const drafted = applyPerkChoice({ state: res.next, perkId: pickId, worldSeed: 1337 });
    expect(drafted.ok).toBe(true);
    expect(drafted.next.chosenPerks).toContain(pickId);
    expect(drafted.next.pendingDraftChoices).toBeUndefined();
    state = drafted.next;
    expect(grantCrawlerXp({ state, amount: xpForNextLevel(2), worldSeed: 1337 }).next.level).toBe(3);
  });

  it("applies chosen perks & masteries to aggregated player gear stats", () => {
    const base = computePlayerGearStats({
      armor: EMPTY_ARMOR,
      heldItem: { itemId: "iron-sword", count: 1 },
      lookup: () => ({ ...ZERO_PIECE, damage: 20 }),
    });
    const boosted = computePlayerGearStats({
      armor: EMPTY_ARMOR,
      heldItem: { itemId: "iron-sword", count: 1 },
      lookup: () => ({ ...ZERO_PIECE, damage: 20 }),
      chosenPerks: ["ironclad-hide", "heavy-hand"],
      masteries: { combat: 5, stealth: 5, harvesting: 1, exploration: 5 },
    });
    expect(boosted.defense).toBeGreaterThan(base.defense);
    expect(boosted.heldDamage).toBeGreaterThan(base.heldDamage);
    expect(boosted.backstabBonus).toBeGreaterThan(base.backstabBonus);
  });

  it("tracks 4 passive masteries up to cap Level 5 cleanly", () => {
    let state = createDefaultProgression();
    state = grantMasteryXp(state, "combat", 1200);
    expect(state.masteries.combat.level).toBe(MAX_MASTERY_LEVEL);
    expect(computeMasteryBonuses({ combat: MAX_MASTERY_LEVEL }).damageMultBonus).toBeCloseTo(0.12);
    const same = grantMasteryXp(state, "combat", 50);
    expect(same.masteries.combat.level).toBe(MAX_MASTERY_LEVEL);
  });
});
