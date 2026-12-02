import { describe, expect, it } from "vitest";
import { loadAudioPrefs } from "./audioPrefs.js";

describe("loadAudioPrefs", () => {
  it("returns 25% music, 75% ambient, and 100% sfx defaults when unset", () => {
    expect(loadAudioPrefs()).toEqual({ muted: false, music: 0.25, ambient: 0.75, sfx: 1.0 });
  });
});
