/** Portrait drift & appearance-hash parity tests across all 30 Havenhold NPCs [REQ-P14-29][REQ-P14-30]. */
import { CITY_NPC_ROSTER } from "@dc2d/content";
import { describe, expect, it } from "vitest";
import { armorForNpcPortrait, computeNpcAppearanceHash } from "./dialoguePortrait.js";

describe("NPC Portraits Parity [REQ-P14-29][REQ-P14-30]", () => {
  it("generates unique rig-synced appearance hashes for all 30 named Havenhold NPCs", () => {
    expect(CITY_NPC_ROSTER.length).toBeGreaterThanOrEqual(30);
    const seen = new Set<string>();
    for (const npc of CITY_NPC_ROSTER) {
      const h = computeNpcAppearanceHash(npc);
      const gear = armorForNpcPortrait(npc.role, npc.id);
      expect(h).toContain(npc.appearance.hairStyle);
      expect(h).toContain(npc.appearance.hairColor);
      expect(h).toContain(gear.chest ?? "-");
      expect(gear.legs).not.toBeNull();
      expect(seen.has(h), `Duplicate appearance/outfit hash for ${npc.id}: ${h}`).toBe(false);
      seen.add(h);
    }
  });
});
