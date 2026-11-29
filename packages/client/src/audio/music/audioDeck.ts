/** One streaming `<audio>` deck routed through a Web Audio gain node for sample-accurate crossfades. */
import { townAudioTrackUrl } from "@dc2d/content";

const MIN_GAIN = 0.0001;

export class AudioDeck {
  private readonly el: HTMLAudioElement;
  private readonly gain: GainNode;
  private stopTimer: ReturnType<typeof setTimeout> | null = null;
  private wantsPlayback = false;
  private playPending = false;
  private currentTrack: string | null = null;

  constructor(private readonly ctx: AudioContext, dst: AudioNode) {
    this.el = new Audio();
    this.el.preload = "auto";
    this.gain = ctx.createGain();
    this.gain.gain.value = MIN_GAIN;
    ctx.createMediaElementSource(this.el).connect(this.gain).connect(dst);
  }

  track(): string | null { return this.currentTrack; }
  isPlaying(): boolean { return this.wantsPlayback; }

  /** Starts `track` from the top and fades it in to `gain` over `fadeSec`. */
  play(track: string, opts: { readonly gain: number; readonly fadeSec: number }): void {
    this.clearStopTimer();
    this.currentTrack = track;
    this.wantsPlayback = true;
    this.el.src = townAudioTrackUrl(track);
    this.el.currentTime = 0;
    this.rampTo(MIN_GAIN, 0);
    this.rampTo(Math.max(MIN_GAIN, opts.gain), opts.fadeSec);
    this.tryPlay();
  }

  /** Fades out and pauses once silent. */
  fadeOut(fadeSec: number): void {
    if (!this.wantsPlayback) return;
    this.wantsPlayback = false;
    this.rampTo(MIN_GAIN, fadeSec);
    this.clearStopTimer();
    this.stopTimer = setTimeout(() => { this.el.pause(); this.stopTimer = null; }, Math.ceil(fadeSec * 1000) + 60);
  }

  setGain(gain: number, fadeSec: number): void {
    if (this.wantsPlayback) this.rampTo(Math.max(MIN_GAIN, gain), fadeSec);
  }

  /** Seconds left in the current track (`Infinity` until metadata loads). */
  remainingSec(): number {
    const d = this.el.duration;
    return Number.isFinite(d) && d > 0 ? Math.max(0, d - this.el.currentTime) : Infinity;
  }

  durationSec(): number {
    return Number.isFinite(this.el.duration) ? this.el.duration : Infinity;
  }

  /** True when playback stopped on its own (track ended or failed to load). */
  hasStalledOut(): boolean {
    return this.wantsPlayback && (this.el.ended || this.el.error !== null);
  }

  hasLoadError(): boolean {
    return this.el.error !== null;
  }

  setSuspended(suspended: boolean): void {
    if (suspended) { this.el.pause(); return; }
    if (this.wantsPlayback && this.el.paused && !this.el.ended) this.tryPlay();
  }

  /** Retries playback blocked by browser autoplay policy until the first user gesture lands. */
  ensurePlaying(): void {
    if (this.wantsPlayback && this.el.paused && !this.el.ended && this.el.error === null) this.tryPlay();
  }

  private tryPlay(): void {
    if (this.playPending) return;
    this.playPending = true;
    void this.el.play().catch(() => {}).finally(() => { this.playPending = false; });
  }

  private rampTo(target: number, fadeSec: number): void {
    const now = this.ctx.currentTime;
    const p = this.gain.gain;
    p.cancelScheduledValues(now);
    p.setValueAtTime(Math.max(MIN_GAIN, p.value), now);
    if (fadeSec <= 0) { p.setValueAtTime(target, now); return; }
    p.linearRampToValueAtTime(target, now + fadeSec);
  }

  private clearStopTimer(): void {
    if (this.stopTimer === null) return;
    clearTimeout(this.stopTimer);
    this.stopTimer = null;
  }
}
