/** Synthesized Web Audio cues for every world interaction, consumable hold loop, doors, and relics. */
import { playNoiseBurst, playSweptNoise, playTone } from "./synthSfx.js";

export type ConsumableCueKind = "bandage" | "eat" | "drink";

const WAVE_SIN = "sine" as const;
const WAVE_TRI = "triangle" as const;

export function synthItemUseCue(ctx: AudioContext, dst: AudioNode, opts: { readonly kind: ConsumableCueKind; readonly finished: boolean }): void {
  if (opts.finished) {
    playTone({ ctx, dst, wave: WAVE_SIN, f0: 523, f1: 784, duration: 0.14, gain: 0.14 });
    playTone({ ctx, dst, wave: WAVE_SIN, f0: 784, f1: 1046, duration: 0.18, gain: 0.12, delay: 0.08 });
    return;
  }
  if (opts.kind === "bandage") {
    playSweptNoise({ ctx, dst, duration: 0.14, f0: 1400, f1: 2400, filterType: "bandpass", gain: 0.12, q: 1.6, attackSec: 0.01, noiseColor: "pink" });
    return;
  }
  if (opts.kind === "drink") {
    playTone({ ctx, dst, wave: WAVE_SIN, f0: 320, f1: 540, duration: 0.10, gain: 0.11 });
    playNoiseBurst({ ctx, dst, duration: 0.08, freq: 920, filterType: "bandpass", gain: 0.08, q: 2.0 });
    return;
  }
  playNoiseBurst({ ctx, dst, duration: 0.07, freq: 1850, filterType: "bandpass", gain: 0.12, q: 2.2 });
  playTone({ ctx, dst, wave: WAVE_TRI, f0: 240, f1: 160, duration: 0.06, gain: 0.09 });
}

export function synthDoorKnock(ctx: AudioContext, dst: AudioNode): void {
  for (const [idx, delay] of [0, 0.13, 0.26].entries()) {
    const pitch = idx === 2 ? 195 : 175;
    playTone({ ctx, dst, wave: WAVE_TRI, f0: pitch, f1: 88, duration: 0.085, gain: 0.2, delay });
    playNoiseBurst({ ctx, dst, duration: 0.055, freq: 720, filterType: "bandpass", gain: 0.15, q: 2.4, delay });
  }
}

export function synthDoorOpen(ctx: AudioContext, dst: AudioNode): void {
  playTone({ ctx, dst, wave: WAVE_TRI, f0: 420, f1: 680, duration: 0.06, gain: 0.12 });
  playSweptNoise({ ctx, dst, duration: 0.18, f0: 290, f1: 480, filterType: "bandpass", gain: 0.1, q: 3.0, attackSec: 0.02, delay: 0.04 });
}

export function synthRelicFanfare(ctx: AudioContext, dst: AudioNode): void {
  const notes = [587.3, 740.0, 880.0, 1174.7] as const;
  notes.forEach((hz, idx) => {
    const delay = idx * 0.085;
    const dur = idx === notes.length - 1 ? 0.36 : 0.14;
    playTone({ ctx, dst, wave: WAVE_SIN, f0: hz, f1: hz, duration: dur, gain: 0.15, delay });
    playTone({ ctx, dst, wave: WAVE_TRI, f0: hz * 0.5, f1: hz * 0.5, duration: dur, gain: 0.08, delay });
  });
}

export type InteractionCueKind = "doorKnock" | "doorOpen" | "relic" | "pageTurn";

export function dispatchInteractionSfx(ctx: AudioContext, dst: AudioNode, kind: InteractionCueKind): void {
  if (kind === "doorKnock") synthDoorKnock(ctx, dst);
  else if (kind === "doorOpen") synthDoorOpen(ctx, dst);
  else if (kind === "relic") synthRelicFanfare(ctx, dst);
  else synthPageTurn(ctx, dst);
}

export function synthPageTurn(ctx: AudioContext, dst: AudioNode): void {
  playSweptNoise({ ctx, dst, duration: 0.14, f0: 1600, f1: 2900, filterType: "highpass", gain: 0.11, q: 1.2, attackSec: 0.01, noiseColor: "pink" });
  playTone({ ctx, dst, wave: WAVE_TRI, f0: 360, f1: 260, duration: 0.08, gain: 0.07 });
}
