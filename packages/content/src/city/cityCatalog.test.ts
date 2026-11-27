/** Unit verification for Havenhold City NPC roster, mysteries, secrets, tavern, and affinity math. */
import { describe, expect, it } from "vitest";
import { getItemDef } from "../items/catalog.js";
import { CITY_MYSTERIES } from "./cityMysteries.js";
import { CITY_SECRETS } from "./citySecrets.js";
import { applyAffinityDiscount, COTTAGE_DEED_COST, COTTAGE_FURNITURE_CATALOG, getAffinityDiscount, getAffinityTier } from "./housingCatalog.js";
import { CITY_NPC_ROSTER } from "./npcRoster.js";
import { TAVERN_MENU, TAVERN_REST_COST } from "./tavernCatalog.js";

describe("Havenhold City declarative catalogs", () => {
  it("[REQ-P9-25][REQ-P14-24] defines >= 30 unique named 3D City NPCs with valid schedules and favorite gifts", () => {
    expect(CITY_NPC_ROSTER.length).toBeGreaterThanOrEqual(30);
    const ids = new Set<string>();
    for (const npc of CITY_NPC_ROSTER) {
      expect(ids.has(npc.id)).toBe(false);
      ids.add(npc.id);
      expect(npc.dayRoute.length).toBeGreaterThan(0);
      expect(npc.nightRoute.length).toBeGreaterThan(0);
      expect(new Set(npc.dayRoute.map((w) => w.zoneId)).size).toBe(1);
      expect(new Set(npc.nightRoute.map((w) => w.zoneId)).size).toBe(1);
      expect(npc.voice.baseHz).toBeGreaterThan(80);
      for (const gift of npc.favoriteGifts) expect(getItemDef(gift)).toBeDefined();
    }
  });

  it("[REQ-P9-28] validates Saloon bar offers and 5-Gold Hearth Rest", () => {
    expect(TAVERN_REST_COST).toBe(5);
    expect(TAVERN_MENU.length).toBeGreaterThanOrEqual(5);
    for (const offer of TAVERN_MENU) {
      expect(getItemDef(offer.itemId)).toBeDefined();
      expect(offer.goldCost).toBeGreaterThan(0);
    }
  });

  it("[REQ-P9-31] validates 5 multi-step City Mysteries with valid rewards", () => {
    expect(CITY_MYSTERIES).toHaveLength(5);
    for (const mystery of CITY_MYSTERIES) {
      expect(mystery.stages.length).toBe(3);
      expect(mystery.rewardGold).toBeGreaterThan(0);
      if (mystery.rewardItem) expect(getItemDef(mystery.rewardItem.itemId)).toBeDefined();
    }
  });

  it("[REQ-P9-32] computes 4 affinity trust tiers and 10%-20% shop discounts", () => {
    expect(getAffinityTier(0)).toBe("Stranger");
    expect(getAffinityTier(30)).toBe("Acquaintance");
    expect(getAffinityTier(55)).toBe("Trusted");
    expect(getAffinityTier(85)).toBe("Honored");
    expect(getAffinityDiscount(49)).toBe(0);
    expect(getAffinityDiscount(50)).toBe(0.1);
    expect(getAffinityDiscount(80)).toBe(0.2);
    expect(applyAffinityDiscount(100, 50)).toBe(90);
    expect(applyAffinityDiscount(100, 80)).toBe(80);
    expect(COTTAGE_DEED_COST).toBe(150);
    expect(COTTAGE_FURNITURE_CATALOG.length).toBeGreaterThanOrEqual(10);
  });

  it("[REQ-P9-33] validates 12 unique hidden Havenhold Lore Tomes & Curios", () => {
    expect(CITY_SECRETS).toHaveLength(12);
    const ids = new Set<string>();
    for (const secret of CITY_SECRETS) {
      expect(ids.has(secret.id)).toBe(false);
      ids.add(secret.id);
      expect(secret.rewardGold).toBeGreaterThan(0);
    }
  });
});
