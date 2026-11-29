/** Unit tests for playlist queueing, fight-mood hysteresis, and place/mood audio scene resolution. */
import { DEFAULT_TOWN_AUDIO, type TownAudioConfig } from "@dc2d/content";
import { describe, expect, it } from "vitest";
import { resolveAudioScene } from "./audioScene.js";
import { COMBAT_RELEASE_SEC, INITIAL_MUSIC_MOOD, stepMusicMood } from "./musicMood.js";
import { pickNextTrack, pickOpeningTrack } from "./musicPlaylist.js";

const PRIMARY = "Tavern_Primary.mp3";
const TAVERN_1 = "Tavern_Music_1.mp3";
const TAVERN = { primary: PRIMARY, tracks: [TAVERN_1, "Tavern_Music_2.mp3"] };

describe("music playlist queue", () => {
  it("always opens on the primary track", () => {
    for (const r of [0, 0.5, 0.99]) expect(pickOpeningTrack(TAVERN, () => r)).toBe(PRIMARY);
  });

  it("opens on a random track when no primary is set", () => {
    expect(pickOpeningTrack({ tracks: ["a.mp3", "b.mp3"] }, () => 0.99)).toBe("b.mp3");
  });

  it("never repeats the previous track while alternatives exist", () => {
    for (const r of [0, 0.3, 0.6, 0.99]) {
      expect(pickNextTrack({ playlist: TAVERN, previous: TAVERN_1, random: () => r })).not.toBe(TAVERN_1);
    }
  });

  it("re-queues the primary after the opener and loops single-track playlists", () => {
    expect(pickNextTrack({ playlist: TAVERN, previous: "Tavern_Music_2.mp3", random: () => 0 })).toBe(PRIMARY);
    expect(pickNextTrack({ playlist: { primary: "solo.mp3", tracks: [] }, previous: "solo.mp3", random: Math.random })).toBe("solo.mp3");
  });
});

describe("music mood", () => {
  it("prioritizes boss, then holds combat for the release window", () => {
    const boss = stepMusicMood(INITIAL_MUSIC_MOOD, { bossActive: true, engaged: false, dt: 0.016 });
    expect(boss.mood).toBe("boss");
    const fight = stepMusicMood(INITIAL_MUSIC_MOOD, { bossActive: false, engaged: true, dt: 0.016 });
    const lingering = stepMusicMood(fight, { bossActive: false, engaged: false, dt: COMBAT_RELEASE_SEC - 1 });
    expect(lingering.mood).toBe("combat");
    expect(stepMusicMood(lingering, { bossActive: false, engaged: false, dt: 2 }).mood).toBe("explore");
  });
});

describe("audio scene resolution", () => {
  const base = { config: DEFAULT_TOWN_AUDIO, interiorScene: null, zoneId: "overworld", inTown: true, mood: "explore" as const };

  it("switches between town and wilderness music", () => {
    expect(resolveAudioScene(base).music?.primary).toBe("Town_Background_Music_1.mp3");
    expect(resolveAudioScene({ ...base, inTown: false }).music?.primary).toBe("Forest_Ambient_Music_Loop.mp3");
  });

  it("plays building interior music and falls back to town audio for unauthored interiors", () => {
    const tavern = resolveAudioScene({ ...base, zoneId: "interior:tavern", interiorScene: DEFAULT_TOWN_AUDIO.buildings!["rusty-flagon"]! });
    expect(tavern.music?.primary).toBe(PRIMARY);
    const smithy = resolveAudioScene({ ...base, zoneId: "interior:blacksmith" });
    expect(smithy.musicKey).toBe(resolveAudioScene(base).musicKey);
  });

  it("overrides with boss music, and keeps exploration music for combat without a combat playlist", () => {
    expect(resolveAudioScene({ ...base, inTown: false, mood: "boss" }).music?.primary).toBe("Boss_Encounter_Music.mp3");
    expect(resolveAudioScene({ ...base, mood: "combat" }).musicKey).toBe(resolveAudioScene(base).musicKey);
    const withCombat: TownAudioConfig = { ...DEFAULT_TOWN_AUDIO, combat: { tracks: ["fight.mp3"] } };
    expect(resolveAudioScene({ ...base, config: withCombat, mood: "combat" }).music?.tracks).toEqual(["fight.mp3"]);
  });
});
