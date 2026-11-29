/** Typed town audio schema: per-scene music & ambience playlists authored in the Town Editor (`TownMapDocument.audio`). */

/** Ordered playlist of audio files under `/assets/music/` (file names, e.g. `"Tavern_Primary.mp3"`). */
export interface AudioPlaylist {
  /** Track always played first whenever the playlist (re)starts. */
  readonly primary?: string | undefined;
  /** Extra tracks randomly queued (together with the primary) after the opening track. */
  readonly tracks: readonly string[];
  /** Playlist gain multiplier `0..1` (defaults to `1`). */
  readonly volume?: number | undefined;
}

/** Music + ambient sound pair for one place (inside town, outside town, or a building interior). */
export interface TownAudioScene {
  readonly music?: AudioPlaylist | undefined;
  readonly ambience?: AudioPlaylist | undefined;
}

export interface TownAudioConfig {
  /** Inside the town outline (overworld floor 1). */
  readonly town?: TownAudioScene | undefined;
  /** Exploration everywhere outside the town (wilderness, other floors). */
  readonly wilderness?: TownAudioScene | undefined;
  /** Music override while hostiles are actively engaging the player. */
  readonly combat?: AudioPlaylist | undefined;
  /** Music override while a floor boss health bar is active. */
  readonly boss?: AudioPlaylist | undefined;
  /** Interior scenes keyed by placed building id (played inside the building's linked interior). */
  readonly buildings?: Readonly<Record<string, TownAudioScene>> | undefined;
}
