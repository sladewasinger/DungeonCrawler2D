/** Drives the music & ambience playlist channels from the player's place (interior / town / wilderness) and fight mood. */
import { getActiveTownMap, resolveInteriorAudioScene, resolveTownAudioConfig } from "@dc2d/content";
import { isInHavenholdCity, type PlayerSnapshot, type WorldChunkCache } from "@dc2d/engine";
import { resolveAudioScene } from "./audioScene.js";
import {
  INITIAL_MUSIC_MOOD, hasEngagedHostile, stepMusicMood, type MusicCombatCues, type MusicMoodState,
} from "./musicMood.js";
import { PlaylistChannel } from "./playlistChannel.js";

export interface MusicPlace {
  readonly zoneId: string;
  readonly inTown: boolean;
}

export interface MusicDirectorFrame {
  readonly ctx: AudioContext;
  readonly musicDst: AudioNode;
  readonly ambienceDst: AudioNode;
  readonly dt: number;
  readonly local: PlayerSnapshot | undefined;
  readonly cache: WorldChunkCache;
  readonly combat?: MusicCombatCues | undefined;
}

/** Town-gate crossings must hold this long before the soundtrack switches (avoids flapping on the boundary). */
const TOWN_EDGE_SETTLE_SEC = 1.2;

/** Pure place classification: town audio only plays inside the town outline on overworld floor 1. */
function resolveMusicPlace(cache: WorldChunkCache, local: PlayerSnapshot | undefined): MusicPlace {
  const townFloor = cache.zoneId === "overworld" && cache.getFloorNumber() === 1;
  return { zoneId: cache.zoneId, inTown: Boolean(local && townFloor && isInHavenholdCity(local.x, local.y)) };
}

export class MusicDirector {
  private readonly music = new PlaylistChannel({ trackCrossfadeSec: 4, sceneFadeSec: 2.5 });
  private readonly ambience = new PlaylistChannel({ trackCrossfadeSec: 3, sceneFadeSec: 2 });
  private mood: MusicMoodState = INITIAL_MUSIC_MOOD;
  private place: MusicPlace | null = null;
  private pendingTownSec = 0;

  update(frame: MusicDirectorFrame): void {
    const engaged = hasEngagedHostile(frame.combat?.entities ?? [], frame.local);
    this.mood = stepMusicMood(this.mood, { bossActive: Boolean(frame.combat?.bossActive), engaged, dt: frame.dt });
    const place = this.settlePlace(resolveMusicPlace(frame.cache, frame.local), frame.dt);
    const doc = getActiveTownMap();
    const scene = resolveAudioScene({
      config: resolveTownAudioConfig(doc),
      interiorScene: place.zoneId.startsWith("interior:") ? resolveInteriorAudioScene(doc, place.zoneId) : null,
      zoneId: place.zoneId, inTown: place.inTown, mood: this.mood.mood,
    });
    const musicBus = { ctx: frame.ctx, dst: frame.musicDst };
    const ambienceBus = { ctx: frame.ctx, dst: frame.ambienceDst };
    this.music.setPlaylist(musicBus, scene.musicKey, scene.music);
    this.ambience.setPlaylist(ambienceBus, scene.ambienceKey, scene.ambience);
    this.music.update(musicBus);
    this.ambience.update(ambienceBus);
  }

  setSuspended(suspended: boolean): void {
    this.music.setSuspended(suspended);
    this.ambience.setSuspended(suspended);
  }

  /** Zone changes (door transitions) apply instantly; town-edge crossings settle first. */
  private settlePlace(next: MusicPlace, dt: number): MusicPlace {
    const cur = this.place;
    if (!cur || cur.zoneId !== next.zoneId || cur.inTown === next.inTown) {
      this.pendingTownSec = 0;
      this.place = next;
      return next;
    }
    this.pendingTownSec += dt;
    if (this.pendingTownSec < TOWN_EDGE_SETTLE_SEC) return cur;
    this.pendingTownSec = 0;
    this.place = next;
    return next;
  }
}
