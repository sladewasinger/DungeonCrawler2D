/** Unit verification for Phase 10 Perk Catalog, Masteries, and Floor Boss specs [REQ-P10-02]. */
import { describe, expect, it } from "vitest";
import { computeMasteryBonuses } from "./masteries.js";
import { PERK_CATALOG, aggregatePerkModifiers } from "./perks.js";
import { IRONBOUND_WARDEN_SPEC, scaleWardenBossMaxHp } from "./bossSpecs.js";

describe("Phase 10 Progression Catalog", () => {
  it("[REQ-P10-02] defines at least 18 unique perks with descriptions and measurable modifiers", () => {
    expect(PERK_CATALOG.length).toBeGreaterThanOrEqual(18);
    const ids = new Set<string>();
    for (const p of PERK_CATALOG) {
      expect(ids.has(p.id)).toBe(false);
      ids.add(p.id);
      expect(p.name.trim().length).toBeGreaterThan(2);
      expect(p.description.trim().length).toBeGreaterThan(10);
      const nonZero = Object.values(p.modifiers).filter((v) => typeof v === "number" && v !== 0);
      expect(nonZero.length).toBeGreaterThan(0);
    }
    const agg = aggregatePerkModifiers(["bloodletter", "crit-mastery", "bloodletter"]);
    expect(agg.bleedDamageBonus).toBe(3);
    expect(agg.critChanceBonus).toBeCloseTo(0.10, 5);
  });

  it("scales 4 passive masteries and Ironbound Warden boss HP cleanly", () => {
    const m = computeMasteryBonuses({ combat: 5, stealth: 5, harvesting: 5, exploration: 5 });
    expect(m.damageMultBonus).toBeCloseTo(0.12, 5);
    expect(m.fogRadiusBonus).toBe(8);
    expect(scaleWardenBossMaxHp(1)).toBe(IRONBOUND_WARDEN_SPEC.baseHp);
    expect(scaleWardenBossMaxHp(2)).toBeGreaterThan(scaleWardenBossMaxHp(1));
  });
});
