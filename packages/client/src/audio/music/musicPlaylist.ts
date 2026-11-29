/** Pure playlist queueing: primary-first opening track, then non-repeating random picks from the whole pool. */
import type { AudioPlaylist } from "@dc2d/content";

export type RandomSource = () => number;

function playlistPool(playlist: AudioPlaylist): readonly string[] {
  const all = playlist.primary ? [playlist.primary, ...playlist.tracks] : playlist.tracks;
  return [...new Set(all.filter((t) => t.length > 0))];
}

function pickRandom(pool: readonly string[], random: RandomSource): string | null {
  if (pool.length === 0) return null;
  const idx = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[idx] ?? null;
}

/** First track whenever the playlist starts: always the primary when one is set. */
export function pickOpeningTrack(playlist: AudioPlaylist, random: RandomSource): string | null {
  if (playlist.primary) return playlist.primary;
  return pickRandom(playlistPool(playlist), random);
}

/** Next queued track after `previous`, avoiding an immediate repeat whenever the pool has alternatives. */
export function pickNextTrack(opts: {
  readonly playlist: AudioPlaylist;
  readonly previous: string | null;
  readonly random: RandomSource;
}): string | null {
  const pool = playlistPool(opts.playlist);
  if (pool.length <= 1) return pool[0] ?? null;
  return pickRandom(pool.filter((t) => t !== opts.previous), opts.random);
}

/** Stable identity of a playlist's contents, used to detect authored edits. */
export function playlistSignature(playlist: AudioPlaylist | undefined): string {
  if (!playlist) return "none";
  return `${playlist.primary ?? ""}>${playlist.tracks.join(",")}@${playlist.volume ?? 1}`;
}

export function playlistGain(playlist: AudioPlaylist): number {
  return Math.max(0, Math.min(1, playlist.volume ?? 1));
}
