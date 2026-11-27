/** Unit checks for rich non-repeating, human-sounding dialogue coverage & emotion tags across all 30 NPCs [REQ-P14-31][REQ-P14-32]. */
import { describe, expect, it } from "vitest";
import { getNpcDialogueSpec } from "../dialogueTrees.js";
import { CITY_NPC_ROSTER, type CityNpcDef } from "../npcRoster.js";

function verifyNpcHumanDialogue(npc: CityNpcDef): void {
  const spec = getNpcDialogueSpec(npc.id, npc.ambientLines[0]);
  expect(spec.greetings.length).toBeGreaterThanOrEqual(6);
  expect(new Set(spec.greetings).size).toBeGreaterThanOrEqual(6);
  expect(spec.greeting).not.toBe(spec.tierLines.Stranger);
  expect(spec.topics.length).toBeGreaterThanOrEqual(3);
  for (const t of spec.topics) expect(t.emotion).toBeTruthy();
  const gossip = spec.topics.find((t) => t.id === "gossip");
  expect(gossip?.line ?? "").not.toContain(npc.name);
  for (const line of spec.worldReactiveLines) expect(line).not.toContain(npc.name);
  expect(spec.nightLine).not.toContain(npc.name);
  for (const resp of Object.values(spec.giftResponses)) expect(resp).not.toContain(npc.name);
  expect(spec.worldReactiveLines.length).toBeGreaterThanOrEqual(3);
  expect(spec.nightLine.length).toBeGreaterThan(8);
  const serviceNpcs = new Set(["merchant-valeria", "smith-bramwell", "barkeep-barnaby", "artisan-clara"]);
  if (serviceNpcs.has(npc.id)) expect(spec.choices[0]?.action).not.toBe("close");
}

describe("Havenhold Dialogue Coverage [REQ-P14-31][REQ-P14-32]", () => {
  it("gives all 30 NPCs 6+ varied greetings, 3+ emotion-tagged topics, night & world-reactive lines, and no self-gossip", () => {
    for (const npc of CITY_NPC_ROSTER) verifyNpcHumanDialogue(npc);
  });
});
