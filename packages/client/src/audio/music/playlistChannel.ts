/** Two-deck playlist channel: seamless track-to-track crossfades and scene-change crossfades on one mixer bus. */
import type { AudioPlaylist } from "@dc2d/content";
import { AudioDeck } from "./audioDeck.js";
import { pickNextTrack, pickOpeningTrack, playlistGain, type RandomSource } from "./musicPlaylist.js";

export interface PlaylistChannelTiming {
  /** Overlap between consecutive tracks of the same playlist. */
  readonly trackCrossfadeSec: number;
  /** Crossfade when the active playlist changes (entering a building, combat, etc.). */
  readonly sceneFadeSec: number;
}

const MAX_CROSSFADE_FRACTION = 0.25;
const MAX_LOAD_FAILURES = 4;

export class PlaylistChannel {
  private decks: readonly [AudioDeck, AudioDeck] | null = null;
  private activeIdx = 0;
  private loadFailures = 0;
  private key: string | null = null;
  private playlist: AudioPlaylist | null = null;

  constructor(private readonly timing: PlaylistChannelTiming, private readonly random: RandomSource = Math.random) {}

  /** Switches playlists when `key` changes; an empty playlist fades the channel to silence. */
  setPlaylist(bus: { readonly ctx: AudioContext; readonly dst: AudioNode }, key: string, playlist: AudioPlaylist | undefined): void {
    if (key === this.key) return;
    this.key = key;
    this.loadFailures = 0;
    const opening = playlist ? pickOpeningTrack(playlist, this.random) : null;
    if (!playlist || !opening) {
      this.playlist = null;
      this.activeDeck()?.fadeOut(this.timing.sceneFadeSec);
      return;
    }
    this.playlist = playlist;
    this.crossfadeTo(bus, opening, this.timing.sceneFadeSec);
  }

  /** Per-frame queue advance: starts the next track early so it overlaps the outgoing one. */
  update(bus: { readonly ctx: AudioContext; readonly dst: AudioNode }): void {
    const deck = this.activeDeck();
    if (!deck || !this.playlist || !deck.isPlaying()) return;
    deck.ensurePlaying();
    const fade = this.resolveTrackFade(deck);
    if (fade === null || this.registerLoadFailure(deck)) return;
    const next = pickNextTrack({ playlist: this.playlist, previous: deck.track(), random: this.random });
    if (next) this.crossfadeTo(bus, next, fade);
  }

  /** Crossfade length when the active track is due to hand over, or `null` while it should keep playing. */
  private resolveTrackFade(deck: AudioDeck): number | null {
    if (deck.hasStalledOut()) return 0.05;
    const fade = Math.min(this.timing.trackCrossfadeSec, deck.durationSec() * MAX_CROSSFADE_FRACTION);
    return deck.remainingSec() > fade ? null : fade;
  }

  /** Gives up on a playlist whose files keep failing to load (e.g. a deleted track) instead of thrashing. */
  private registerLoadFailure(deck: AudioDeck): boolean {
    this.loadFailures = deck.hasLoadError() ? this.loadFailures + 1 : 0;
    if (this.loadFailures <= MAX_LOAD_FAILURES) return false;
    this.playlist = null;
    deck.fadeOut(0.05);
    return true;
  }

  setSuspended(suspended: boolean): void {
    for (const deck of this.decks ?? []) deck.setSuspended(suspended);
  }

  private activeDeck(): AudioDeck | null {
    return this.decks?.[this.activeIdx] ?? null;
  }

  private ensureDecks(bus: { readonly ctx: AudioContext; readonly dst: AudioNode }): readonly [AudioDeck, AudioDeck] {
    this.decks ??= [new AudioDeck(bus.ctx, bus.dst), new AudioDeck(bus.ctx, bus.dst)];
    return this.decks;
  }

  private crossfadeTo(bus: { readonly ctx: AudioContext; readonly dst: AudioNode }, track: string, fadeSec: number): void {
    const [first, second] = this.ensureDecks(bus);
    const outgoing = this.activeIdx === 0 ? first : second;
    const incoming = this.activeIdx === 0 ? second : first;
    outgoing.fadeOut(fadeSec);
    this.activeIdx = 1 - this.activeIdx;
    incoming.play(track, { gain: this.playlist ? playlistGain(this.playlist) : 1, fadeSec });
  }
}
