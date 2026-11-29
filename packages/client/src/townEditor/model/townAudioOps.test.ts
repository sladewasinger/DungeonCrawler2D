/** Unit tests for Town Editor audio playlist ops and scene/mood/building target writes. */
import { describe, expect, it } from "vitest";
import {
  addPlaylistTrack, readTargetPlaylist, removePlaylistTrack, setPlaylistPrimary, setPlaylistVolume, writeTargetPlaylist,
} from "./townAudioOps.js";

describe("town audio playlist ops", () => {
  it("first added track becomes primary, later ones queue without duplicates", () => {
    const one = addPlaylistTrack(undefined, "a.mp3");
    expect(one).toEqual({ tracks: [], primary: "a.mp3" });
    const two = addPlaylistTrack(addPlaylistTrack(one, "b.mp3"), "b.mp3");
    expect(two.tracks).toEqual(["b.mp3"]);
  });

  it("promoting a queued track demotes the old primary into the queue", () => {
    const next = setPlaylistPrimary({ primary: "a.mp3", tracks: ["b.mp3", "c.mp3"] }, "c.mp3");
    expect(next.primary).toBe("c.mp3");
    expect(next.tracks).toEqual(["a.mp3", "b.mp3"]);
  });

  it("removes tracks and clamps volume (full volume stored as default)", () => {
    expect(removePlaylistTrack({ primary: "a.mp3", tracks: ["b.mp3"] }, "a.mp3")).toEqual({ primary: undefined, tracks: ["b.mp3"] });
    expect(setPlaylistVolume(undefined, 1.4).volume).toBeUndefined();
    expect(setPlaylistVolume(undefined, 0.333).volume).toBe(0.33);
  });

  it("writes and reads scene, mood, and building targets, tidying empty playlists", () => {
    const tavern = { kind: "building", buildingId: "rusty-flagon", channel: "music" } as const;
    let cfg = writeTargetPlaylist({}, tavern, { primary: "t.mp3", tracks: [] });
    cfg = writeTargetPlaylist(cfg, { kind: "mood", mood: "boss" }, { primary: "boss.mp3", tracks: [] });
    expect(readTargetPlaylist(cfg, tavern)?.primary).toBe("t.mp3");
    expect(cfg.boss?.primary).toBe("boss.mp3");
    const cleared = writeTargetPlaylist(cfg, { kind: "scene", scene: "town", channel: "ambience" }, { tracks: [] });
    expect(cleared.town?.ambience).toBeUndefined();
  });
});
