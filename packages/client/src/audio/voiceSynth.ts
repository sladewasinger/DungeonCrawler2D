/** Procedural Web Audio Animalese-style dialogue voice synth driven by CityVoiceProfile [REQ-P9-27]. */
import type { CityVoiceProfile } from "@dc2d/content";

export interface VoiceGrainParams {
  readonly freqHz: number;
  readonly durSec: number;
  readonly oscType: OscillatorType;
  readonly gain: number;
}

const VOWEL_FORMANT_MULT: Readonly<Record<string, number>> = {
  a: 1.0, e: 1.12, i: 1.24, o: 0.9, u: 0.82,
};

/** Pure deterministic character-to-pitch mapper tested headless without DOM/WebAudio. */
export function computeVoiceGrainForChar(ch: string, profile: CityVoiceProfile, stepIndex = 0): VoiceGrainParams | null {
  const lower = ch.toLowerCase();
  if (!/[a-z0-9]/.test(lower)) return null;
  const vowelMult = VOWEL_FORMANT_MULT[lower] ?? 1 + ((lower.charCodeAt(0) % 7) - 3) * 0.04;
  const cadence = Math.sin(stepIndex * 1.35) * 0.08 * profile.baseHz;
  const freqHz = Math.max(85, Math.min(820, profile.baseHz * vowelMult + cadence));
  const durSec = Math.max(0.032, Math.min(0.085, (profile.cadenceMs * 1.4) / 1000));
  return {
    freqHz: Math.round(freqHz),
    durSec,
    oscType: profile.waveform,
    gain: profile.waveform === "square" || profile.waveform === "sawtooth" ? 0.07 : 0.11,
  };
}

export function playAnimaleseChar(opts: {
  readonly ctx: AudioContext | null;
  readonly dst: AudioNode | null;
  readonly ch: string;
  readonly profile: CityVoiceProfile;
  readonly stepIndex: number;
}): boolean {
  if (!opts.ctx || !opts.dst) return false;
  const grain = computeVoiceGrainForChar(opts.ch, opts.profile, opts.stepIndex);
  if (!grain) return false;
  const t0 = opts.ctx.currentTime;
  const osc = opts.ctx.createOscillator();
  const env = opts.ctx.createGain();
  osc.type = grain.oscType;
  osc.frequency.setValueAtTime(grain.freqHz, t0);
  osc.frequency.exponentialRampToValueAtTime(grain.freqHz * 1.07, t0 + grain.durSec);
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(grain.gain, t0 + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + grain.durSec);
  osc.connect(env);
  env.connect(opts.dst);
  osc.start(t0);
  osc.stop(t0 + grain.durSec + 0.005);
  return true;
}
