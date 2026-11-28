/** Procedural Web Audio SFX for Havenhold ambient critters (chicken cluck, pigeon coo, duck quack, cat purr). */
import { playNoiseBurst, playTone } from "../synthSfx.js";

export type CritterAudioSpecies = "chicken" | "pigeon" | "duck" | "cat";

export function synthAnimalCue(ctx: AudioContext, dst: AudioNode, species: CritterAudioSpecies): void {
  if (species === "chicken") {
    for (const delay of [0, 0.12, 0.25]) {
      playTone({ ctx, dst, wave: "sawtooth", f0: 440, f1: 690, duration: 0.08, holdSec: 0.02, gain: 0.16, delay });
      playNoiseBurst({ ctx, dst, duration: 0.07, freq: 1400, filterType: "bandpass", gain: 0.11, noiseColor: "white", q: 3.0, delay: delay + 0.01 });
    }
    return;
  }
  if (species === "pigeon") {
    playTone({ ctx, dst, wave: "sine", f0: 330, f1: 390, duration: 0.13, holdSec: 0.04, gain: 0.14 });
    playTone({ ctx, dst, wave: "sine", f0: 390, f1: 290, duration: 0.16, holdSec: 0.05, gain: 0.13, delay: 0.11 });
    playNoiseBurst({ ctx, dst, duration: 0.18, freq: 1800, filterType: "bandpass", gain: 0.09, noiseColor: "pink", q: 2.2, delay: 0.02 });
    return;
  }
  if (species === "duck") {
    for (const delay of [0, 0.14]) {
      playTone({ ctx, dst, wave: "square", f0: 560, f1: 390, duration: 0.10, holdSec: 0.03, gain: 0.12, delay });
      playNoiseBurst({ ctx, dst, duration: 0.10, freq: 950, filterType: "bandpass", gain: 0.12, noiseColor: "pink", q: 4.0, delay });
    }
    return;
  }
  playTone({ ctx, dst, wave: "triangle", f0: 420, f1: 580, duration: 0.18, holdSec: 0.05, gain: 0.13 });
  playTone({ ctx, dst, wave: "sine", f0: 580, f1: 450, duration: 0.22, holdSec: 0.04, gain: 0.11, delay: 0.14 });
}
