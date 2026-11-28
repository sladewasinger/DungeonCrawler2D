/** Unit tests for Discovery Index progressive unlocks and default kid-friendly nudity censoring. */
import { describe, expect, it } from "vitest";
import { isNudityCensorEnabled, setNudityCensorEnabled } from "../../render/character/characterSprites.js";
import { resolveStyledLayerStack } from "../../render/character/atlas/playerPortraitBake.js";
import { loadSettingsPrefs } from "../settings/settingsPrefs.js";
import { DiscoveryIndexStore } from "./discoveryIndexStore.js";

const SAMPLE_LOOK = {
  body: "male" as const, skin: "warm" as const, eyeColor: "amber" as const,
  hairStyle: "short" as const, hairColor: "brown" as const,
};

describe("DiscoveryIndexStore & kid-friendly censoring defaults", () => {
  it("tracks spotted silhouettes vs >=1 kill unlocks, NPC meets, POIs, and reset", () => {
    const store = new DiscoveryIndexStore();
    store.reset();
    expect(store.snapshot().entities.wolf).toBeUndefined();

    store.recordSpotted("wolf");
    expect(store.snapshot().entities.wolf).toEqual({ spotted: true, kills: 0 });

    store.recordKill("wolf");
    expect(store.snapshot().entities.wolf).toEqual({ spotted: true, kills: 1 });
    expect(store.snapshot().stats.kills).toBe(1);

    store.recordNpcTalk("barkeep-barnaby");
    store.recordPoi("ancient-waystone");
    expect(store.snapshot().npcs).toContain("barkeep-barnaby");
    expect(store.snapshot().pois).toContain("ancient-waystone");

    store.reset();
    expect(store.snapshot().npcs).toHaveLength(0);
    expect(store.snapshot().stats.kills).toBe(0);
  });

  it("enables censorNudity by default and dresses unequipped player/NPC stacks", () => {
    expect(loadSettingsPrefs().censorNudity).toBe(true);
    setNudityCensorEnabled(true);
    expect(isNudityCensorEnabled()).toBe(true);

    const dressed = resolveStyledLayerStack(SAMPLE_LOOK, { head: null, chest: null, legs: null, feet: null, offhand: null });
    expect(dressed.some((l) => l.id === "armor-chest-leather-tunic-male" && l.recolorPrimary === "#e8dfd0")).toBe(true);
    expect(dressed.some((l) => l.id === "armor-legs-leather-leggings-male" && l.recolorPrimary === "#475569")).toBe(true);

    setNudityCensorEnabled(false);
    const bare = resolveStyledLayerStack(SAMPLE_LOOK, { head: null, chest: null, legs: null, feet: null, offhand: null });
    expect(bare.some((l) => l.id === "armor-chest-leather-tunic-male")).toBe(false);
    setNudityCensorEnabled(true);
  });
});
