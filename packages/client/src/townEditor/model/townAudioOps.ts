/** Pure Town Editor ops for authored town audio: scene/mood/building playlist targets and playlist track edits. */
import type { AudioPlaylist, TownAudioConfig, TownAudioScene } from "@dc2d/content";
import type { EditorSnapshot } from "./editorTypes.js";

export type AudioChannelId = "music" | "ambience";

export type TownAudioTarget =
  | { readonly kind: "scene"; readonly scene: "town" | "wilderness"; readonly channel: AudioChannelId }
  | { readonly kind: "mood"; readonly mood: "combat" | "boss" }
  | { readonly kind: "building"; readonly buildingId: string; readonly channel: AudioChannelId };

export function withTownAudioEdit(snap: EditorSnapshot, audio: TownAudioConfig): EditorSnapshot {
  return { ...snap, townMap: { ...snap.townMap, audio } };
}

/** Normalizes an emptied playlist to `undefined` so saved maps stay tidy. */
function tidyPlaylist(playlist: AudioPlaylist | undefined): AudioPlaylist | undefined {
  if (!playlist || (!playlist.primary && playlist.tracks.length === 0)) return undefined;
  return playlist;
}

function withSceneChannel(scene: TownAudioScene | undefined, channel: AudioChannelId, playlist: AudioPlaylist | undefined): TownAudioScene {
  return { ...scene, [channel]: tidyPlaylist(playlist) };
}

export function readTargetPlaylist(config: TownAudioConfig, target: TownAudioTarget): AudioPlaylist | undefined {
  if (target.kind === "mood") return config[target.mood];
  if (target.kind === "scene") return config[target.scene]?.[target.channel];
  return config.buildings?.[target.buildingId]?.[target.channel];
}

export function writeTargetPlaylist(config: TownAudioConfig, target: TownAudioTarget, playlist: AudioPlaylist | undefined): TownAudioConfig {
  if (target.kind === "mood") return { ...config, [target.mood]: tidyPlaylist(playlist) };
  if (target.kind === "scene") return { ...config, [target.scene]: withSceneChannel(config[target.scene], target.channel, playlist) };
  const buildings = config.buildings ?? {};
  const scene = withSceneChannel(buildings[target.buildingId], target.channel, playlist);
  return { ...config, buildings: { ...buildings, [target.buildingId]: scene } };
}

const EMPTY_PLAYLIST: AudioPlaylist = { tracks: [] };

/** Sets the opening track; a previous primary drops into the random queue so it is not lost. */
export function setPlaylistPrimary(playlist: AudioPlaylist | undefined, track: string | null): AudioPlaylist {
  const base = playlist ?? EMPTY_PLAYLIST;
  const demoted = base.primary && base.primary !== track ? [base.primary] : [];
  const tracks = [...demoted, ...base.tracks].filter((t) => t !== track);
  return { ...base, primary: track ?? undefined, tracks: [...new Set(tracks)] };
}

export function addPlaylistTrack(playlist: AudioPlaylist | undefined, track: string): AudioPlaylist {
  const base = playlist ?? EMPTY_PLAYLIST;
  if (!base.primary) return { ...base, primary: track, tracks: base.tracks.filter((t) => t !== track) };
  if (base.primary === track || base.tracks.includes(track)) return base;
  return { ...base, tracks: [...base.tracks, track] };
}

export function removePlaylistTrack(playlist: AudioPlaylist | undefined, track: string): AudioPlaylist {
  const base = playlist ?? EMPTY_PLAYLIST;
  return { ...base, primary: base.primary === track ? undefined : base.primary, tracks: base.tracks.filter((t) => t !== track) };
}

export function setPlaylistVolume(playlist: AudioPlaylist | undefined, volume: number): AudioPlaylist {
  const clamped = Math.round(Math.max(0, Math.min(1, volume)) * 100) / 100;
  return { ...(playlist ?? EMPTY_PLAYLIST), volume: clamped >= 1 ? undefined : clamped };
}
