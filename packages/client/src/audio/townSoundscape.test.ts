/** Unit checks for Havenhold 7-district soundscape, night shift, bell chime, ducking & footstep timbres [REQ-P14-37]. */
import { TOWN_SURFACES, getActiveTownLayout } from "@dc2d/content";
import { describe, expect, it } from "vitest";
import {
  DIALOGUE_DUCK_FACTOR, allSurfaceTimbresMapped, detectHourlyBellChime,
  resolveSurfaceFootstepTimbre, resolveTownSoundscapeProfile,
} from "./townSoundscape.js";

describe("Havenhold Town Soundscape [REQ-P14-37]", () => {
  it("resolves distinct day/night district beds across all 7 zones and ducks cleanly in dialogue", () => {
    const zones = new Set<string>();
    const samples = getActiveTownLayout().zones
      .filter((z) => z.kind === "district")
      .map((z): readonly [number, number] => {
        const xs = z.polygon.map((p) => p[0]);
        const ys = z.polygon.map((p) => p[1]);
        return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
      });
    for (const [x, y] of samples) {
      const day = resolveTownSoundscapeProfile({ x, y, dayPhase: 0.5, dialogueOpen: false });
      const night = resolveTownSoundscapeProfile({ x, y, dayPhase: 0.92, dialogueOpen: false });
      const ducked = resolveTownSoundscapeProfile({ x, y, dayPhase: 0.5, dialogueOpen: true });
      zones.add(day.zone);
      expect(day.nightVariant).toBe(false);
      expect(night.nightVariant).toBe(true);
      expect(ducked.bedGain).toBeCloseTo(day.bedGain * DIALOGUE_DUCK_FACTOR, 2);
    }
    expect(zones.size).toBe(7);
  });

  it("triggers hourly bell chimes and maps all walkable town surfaces to footstep timbres", () => {
    expect(detectHourlyBellChime(0.499, 0.501)).toBe(12);
    expect(detectHourlyBellChime(0.51, 0.52)).toBeNull();
    expect(allSurfaceTimbresMapped()).toBe(true);
    for (const sf of TOWN_SURFACES) {
      expect(resolveSurfaceFootstepTimbre(sf)).toBeTruthy();
    }
  });
});
