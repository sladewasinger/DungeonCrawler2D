/** Shared procedural audio waveform & filter primitives for content rosters and client synths. */
export type VoiceWaveform = "sine" | "triangle" | "square" | "sawtooth";
export type AudioFilterKind = "bandpass" | "lowpass" | "highpass";

export const W_SIN: VoiceWaveform = "sine";
export const W_TRI: VoiceWaveform = "triangle";
export const W_SQR: VoiceWaveform = "square";
export const W_SAW: VoiceWaveform = "sawtooth";

export const F_BP: AudioFilterKind = "bandpass";
export const F_LP: AudioFilterKind = "lowpass";
export const F_HP: AudioFilterKind = "highpass";
