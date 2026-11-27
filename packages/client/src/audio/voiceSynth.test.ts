/** Unit tests for procedural Animalese voice blip synthesis [REQ-P9-27]. */
import { describe, expect, it } from "vitest";
import { getCityNpcDef } from "@dc2d/content";
import { computeVoiceGrainForChar, playAnimaleseChar } from "./voiceSynth.js";

describe("Animalese dialogue voice synthesizer", () => {
  it("[REQ-P9-27][REQ-P14-34] skips punctuation, shapes distinct pitches per NPC timbre, and handles null WebAudio", () => {
    const barnaby = getCityNpcDef("barkeep-barnaby")!.voice;
    const pip = getCityNpcDef("npc-pip")!.voice;
    expect(computeVoiceGrainForChar(" ", barnaby, 0)).toBeNull();
    expect(computeVoiceGrainForChar("!", barnaby, 1)).toBeNull();

    const low = computeVoiceGrainForChar("a", barnaby, 0)!;
    const high = computeVoiceGrainForChar("i", pip, 2)!;
    expect(high.freqHz).toBeGreaterThan(low.freqHz + 60);
    expect(low.oscType).not.toBe(high.oscType);
    expect(playAnimaleseChar({ ctx: null, dst: null, ch: "a", profile: pip, stepIndex: 0 })).toBe(false);
  });
});
