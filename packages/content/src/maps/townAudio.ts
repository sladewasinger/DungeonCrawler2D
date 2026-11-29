/** Default Newbury town audio, track URL helpers, and interior-zone → building audio resolution. */
import type { AudioPlaylist, TownAudioConfig, TownAudioScene } from "./townAudioTypes.js";
import type { TownMapDocument } from "./townMapTypes.js";

/** Public URL folder for town audio. Dev serves the whole repo library (`assets/music/`); builds ship only referenced tracks. */
export const TOWN_AUDIO_TRACK_BASE_URL = "/assets/music/";

export const DEFAULT_TOWN_AUDIO: TownAudioConfig = {
  town: { music: { primary: "Town_Background_Music_1.mp3", tracks: ["Town_Background_Music_2.mp3"] } },
  wilderness: { music: { primary: "Forest_Ambient_Music_Loop.mp3", tracks: [] } },
  boss: { primary: "Boss_Encounter_Music.mp3", tracks: [] },
  buildings: {
    "rusty-flagon": { music: { primary: "Tavern_Primary.mp3", tracks: ["Tavern_Music_1.mp3", "Tavern_Music_2.mp3"] } },
  },
};

/** Audio config authored on the map, falling back to the shipped defaults when the map has none. */
export function resolveTownAudioConfig(doc: TownMapDocument): TownAudioConfig {
  return doc.audio ?? DEFAULT_TOWN_AUDIO;
}

export function townAudioTrackUrl(file: string): string {
  return `${TOWN_AUDIO_TRACK_BASE_URL}${encodeURIComponent(file)}`;
}

/** True when the playlist has at least one playable track. */
export function hasPlayableTracks(playlist: AudioPlaylist | undefined): playlist is AudioPlaylist {
  return Boolean(playlist && (playlist.primary || playlist.tracks.length > 0));
}

function sceneTracks(scene: TownAudioScene | undefined): readonly string[] {
  return [scene?.music, scene?.ambience].flatMap((p) => (p ? [p.primary ?? "", ...p.tracks] : []));
}

/** Every distinct audio file referenced anywhere in `config` (used by asset-integrity checks). */
export function listTownAudioTracks(config: TownAudioConfig): readonly string[] {
  const scenes = [config.town, config.wilderness, { music: config.combat }, { music: config.boss }, ...Object.values(config.buildings ?? {})];
  return [...new Set(scenes.flatMap(sceneTracks).filter((t) => t.length > 0))];
}

/** Finds the placed building whose door links to `interiorZoneId` (e.g. `"interior:tavern"`). */
export function findBuildingIdForInterior(doc: TownMapDocument, interiorZoneId: string): string | null {
  const hit = doc.buildings.find((b) => b.doors.some((d) => d.interiorId === interiorZoneId));
  return hit?.id ?? null;
}

/** Interior scene for an `interior:*` zone, or `null` when the linked building has no authored audio. */
export function resolveInteriorAudioScene(doc: TownMapDocument, interiorZoneId: string): TownAudioScene | null {
  const id = findBuildingIdForInterior(doc, interiorZoneId);
  if (!id) return null;
  return resolveTownAudioConfig(doc).buildings?.[id] ?? null;
}
