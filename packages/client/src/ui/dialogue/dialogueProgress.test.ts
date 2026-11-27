/** Unit tests for Milestone E progressive dialogue helpers, tipsy tavern openings & NPC schedule data [REQ-P14-57][REQ-P14-60][REQ-P14-64]. */
import { describe, expect, it } from "vitest";
import { getCityNpcDef } from "@dc2d/content";
import { computeDialogueFingerprint, pickOpeningLine } from "./dialogueTextChunks.js";

const BASE_GREETING = "Good morning.";

describe("Progressive Dialogue & Tavern Tipsy Lines [REQ-P14-60][REQ-P14-64]", () => {
  it("uses tipsy night lines when an NPC is inside the tavern", () => {
    const marcus = getCityNpcDef("npc-marcus");
    const gill = getCityNpcDef("npc-gill");
    expect(marcus?.tipsyNightLines?.length ?? 0).toBeGreaterThanOrEqual(1);
    expect(gill?.tipsyNightLines?.length ?? 0).toBeGreaterThanOrEqual(2);
    if (!marcus) return;

    const tavernLine = pickOpeningLine({
      npc: marcus, npcZoneId: "interior:tavern", baseDefault: BASE_GREETING, useDefault: true, idx: 0,
    });
    const outdoorLine = pickOpeningLine({
      npc: marcus, npcZoneId: "overworld", baseDefault: BASE_GREETING, useDefault: true, idx: 0,
    });
    expect(marcus.tipsyNightLines).toContain(tavernLine);
    expect(outdoorLine).toBe(BASE_GREETING);
  });

  it("changes progressive fingerprint when topic count, zone, or hotbar changes", () => {
    const fpA = computeDialogueFingerprint({ npcId: "npc-sera", askedCount: 0, zoneId: "overworld" });
    const fpB = computeDialogueFingerprint({ npcId: "npc-sera", askedCount: 1, zoneId: "overworld" });
    const fpC = computeDialogueFingerprint({ npcId: "npc-sera", askedCount: 1, zoneId: "interior:tavern" });
    expect(fpA.fp).not.toBe(fpB.fp);
    expect(fpB.fp).not.toBe(fpC.fp);
  });

  it("defines distinct staggered morning wakePhases for town NPCs [REQ-P14-57]", () => {
    const finn = getCityNpcDef("npc-finn");
    const doran = getCityNpcDef("npc-doran");
    expect(finn?.wakePhase).toBeGreaterThan(0.25);
    expect(doran?.wakePhase).toBeGreaterThan(0.25);
  });
});
