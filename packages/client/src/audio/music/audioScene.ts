/** Pure audio scene resolution: interior / town / wilderness place playlists with boss & combat music overrides. */
import { hasPlayableTracks, type AudioPlaylist, type TownAudioConfig, type TownAudioScene } from "@dc2d/content";
import type { MusicMood } from "./musicMood.js";
import { playlistSignature } from "./musicPlaylist.js";

export interface AudioSceneInput {
  readonly config: TownAudioConfig;
  /** Authored scene for the building linked to the current `interior:*` zone, if any. */
  readonly interiorScene: TownAudioScene | null;
  readonly zoneId: string;
  readonly inTown: boolean;
  readonly mood: MusicMood;
}

export interface ResolvedAudioScene {
  /** Changes whenever the music playlist source or its contents change. */
  readonly musicKey: string;
  readonly music: AudioPlaylist | undefined;
  readonly ambienceKey: string;
  readonly ambience: AudioPlaylist | undefined;
}

interface PlaceScene {
  readonly id: string;
  readonly scene: TownAudioScene;
}

function resolvePlaceScene(input: AudioSceneInput): PlaceScene {
  const town: PlaceScene = { id: "town", scene: input.config.town ?? {} };
  if (input.zoneId.startsWith("interior:")) {
    return input.interiorScene ? { id: `interior:${input.zoneId}`, scene: input.interiorScene } : town;
  }
  return input.inTown ? town : { id: "wilderness", scene: input.config.wilderness ?? {} };
}

function pickPlaceTrack(place: PlaceScene, fallback: PlaceScene, channel: "music" | "ambience"): { readonly id: string; readonly list: AudioPlaylist | undefined } {
  const own = place.scene[channel];
  if (hasPlayableTracks(own) || place.id === fallback.id) return { id: place.id, list: own };
  return { id: fallback.id, list: fallback.scene[channel] };
}

function resolveMoodMusic(input: AudioSceneInput): { readonly id: string; readonly list: AudioPlaylist } | null {
  if (input.mood === "boss" && hasPlayableTracks(input.config.boss)) return { id: "boss", list: input.config.boss };
  if (input.mood !== "explore" && hasPlayableTracks(input.config.combat)) return { id: "combat", list: input.config.combat };
  return null;
}

export function resolveAudioScene(input: AudioSceneInput): ResolvedAudioScene {
  const place = resolvePlaceScene(input);
  const townPlace: PlaceScene = { id: "town", scene: input.config.town ?? {} };
  const fallback = place.id.startsWith("interior:") ? townPlace : place;
  const music = resolveMoodMusic(input) ?? pickPlaceTrack(place, fallback, "music");
  const ambience = pickPlaceTrack(place, fallback, "ambience");
  return {
    musicKey: `${music.id}|${playlistSignature(music.list)}`,
    music: music.list,
    ambienceKey: `${ambience.id}|${playlistSignature(ambience.list)}`,
    ambience: ambience.list,
  };
}
