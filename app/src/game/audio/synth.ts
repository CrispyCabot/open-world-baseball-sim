import type { LoopSynth } from './LoopSynth.js';
import type { SynthVoice } from './SynthVoice.js';

const SILENT = 0.0001;
const CLICK_FREE_ATTACK = 0.003;

/**
 * A gain rising linearly from silence to `peak` over `attack`, holding for `hold`, then dying away exponentially over
 * `decay`. Every block below shapes its sound with one, so nothing starts or stops with a click.
 */
export function envelope(voice: SynthVoice, peak: number, attack: number, decay: number, hold = 0): { gain: GainNode; end: number } {
  const { ctx, out, at } = voice;
  const gain = ctx.createGain();
  const top = Math.max(peak, SILENT * 2);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(top, at + attack);
  if (hold > 0) gain.gain.setValueAtTime(top, at + attack + hold);
  const end = at + attack + hold + decay;
  gain.gain.exponentialRampToValueAtTime(SILENT, end);
  gain.connect(out);
  return { gain, end };
}

function hz(value: number): number {
  return Math.max(20, value);
}

function startNoise(voice: SynthVoice, into: AudioNode, end: number) {
  const source = voice.ctx.createBufferSource();
  source.buffer = voice.noise;
  source.loop = true;
  source.connect(into);
  source.start(voice.at, Math.random() * voice.noise.duration);
  source.stop(end + 0.02);
}

/** Filtered white noise with a quick envelope: hits, scuffs, rattles, the air of a whoosh. `to` sweeps the filter. */
export function noiseBurst(
  voice: SynthVoice,
  { length, volume = 0.5, attack = CLICK_FREE_ATTACK, type = 'bandpass', frequency = 1200, to, q = 1 }: { length: number; volume?: number; attack?: number; type?: BiquadFilterType; frequency?: number; to?: number; q?: number },
): number {
  const { ctx, at, pitch } = voice;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(hz(frequency * pitch), at);
  if (to !== undefined) filter.frequency.exponentialRampToValueAtTime(hz(to * pitch), at + attack + length);
  const { gain, end } = envelope(voice, volume, attack, length);
  filter.connect(gain);
  startNoise(voice, filter, end);
  return end - at;
}

/** A low sine that drops in pitch: a body hit, a door, a ball into a glove. */
export function thump(voice: SynthVoice, { from = 140, to = 55, length = 0.2, volume = 0.6 }: { from?: number; to?: number; length?: number; volume?: number } = {}): number {
  const { ctx, at, pitch } = voice;
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(hz(from * pitch), at);
  osc.frequency.exponentialRampToValueAtTime(hz(to * pitch), at + length * 0.7);
  const { gain, end } = envelope(voice, volume, 0.004, length);
  osc.connect(gain);
  osc.start(at);
  osc.stop(end + 0.02);
  return end - at;
}

/** A tiny falling blip, the soft tick of a button or a switch. */
export function click(voice: SynthVoice, { frequency = 1600, length = 0.04, volume = 0.25, type = 'triangle' }: { frequency?: number; length?: number; volume?: number; type?: OscillatorType } = {}): number {
  const { ctx, at, pitch } = voice;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(hz(frequency * pitch), at);
  osc.frequency.exponentialRampToValueAtTime(hz(frequency * 0.7 * pitch), at + length);
  const { gain, end } = envelope(voice, volume, 0.0015, length);
  osc.connect(gain);
  osc.start(at);
  osc.stop(end + 0.02);
  return end - at;
}

/** Bell-like notes one after another, each a sine with a quieter octave above it that fades first. */
export function chime(voice: SynthVoice, { notes, gap = 0.07, length = 0.5, volume = 0.25, shimmer = 0.3 }: { notes: readonly number[]; gap?: number; length?: number; volume?: number; shimmer?: number }): number {
  const { ctx, pitch } = voice;
  let last = 0;
  notes.forEach((note, index) => {
    const at = voice.at + index * gap;
    const struck = { ...voice, at };
    const partials: [number, number, number][] = [[1, volume, length]];
    if (shimmer > 0) partials.push([2, volume * shimmer, length * 0.45]);
    for (const [ratio, peak, decay] of partials) {
      const osc = ctx.createOscillator();
      osc.frequency.value = hz(note * ratio * pitch);
      const { gain, end } = envelope(struck, peak, 0.004, decay);
      osc.connect(gain);
      osc.start(at);
      osc.stop(end + 0.02);
      last = Math.max(last, end - voice.at);
    }
  });
  return last;
}

/** Band-passed noise swelling in and out while its band sweeps from `from` to `to`: menus, swings, things flying past. */
export function whoosh(voice: SynthVoice, { length = 0.3, from = 400, to = 1800, volume = 0.8, q = 1.1 }: { length?: number; from?: number; to?: number; volume?: number; q?: number } = {}): number {
  return noiseBurst(voice, { length: length * 0.6, attack: length * 0.4, frequency: from, to, q, volume });
}

/** One oscillator gliding from `from` to `to`, optionally softened by a low-pass filter. */
export function sweep(
  voice: SynthVoice,
  { from, to = from, length = 0.2, volume = 0.3, type = 'sine', attack = 0.006, lowpass }: { from: number; to?: number; length?: number; volume?: number; type?: OscillatorType; attack?: number; lowpass?: number },
): number {
  const { ctx, at, pitch } = voice;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(hz(from * pitch), at);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(hz(to * pitch), at + attack + length);
  const { gain, end } = envelope(voice, volume, attack, length);
  if (lowpass === undefined) osc.connect(gain);
  else {
    const filter = ctx.createBiquadFilter();
    filter.frequency.value = hz(lowpass);
    osc.connect(filter).connect(gain);
  }
  osc.start(at);
  osc.stop(end + 0.02);
  return end - at;
}

/** Endless filtered noise for wind, rain, tyres or a crowd's murmur; pitch moves the filter. */
export function noiseLoop(voice: SynthVoice, { type = 'lowpass', frequency = 800, q = 0.7, volume = 0.5 }: { type?: BiquadFilterType; frequency?: number; q?: number; volume?: number } = {}): LoopSynth {
  const { ctx, at, pitch } = voice;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.value = hz(frequency * pitch);
  const gain = ctx.createGain();
  gain.gain.value = volume;
  filter.connect(gain).connect(voice.out);
  const source = ctx.createBufferSource();
  source.buffer = voice.noise;
  source.loop = true;
  source.connect(filter);
  source.start(at, Math.random() * voice.noise.duration);
  return {
    setPitch: (next, when) => filter.frequency.setTargetAtTime(hz(frequency * next), when, 0.05),
    stop: (when) => source.stop(when),
  };
}

/** Two slightly detuned oscillators through a low-pass, for engine hums and sirens; pitch moves both and opens the filter. */
export function toneLoop(
  voice: SynthVoice,
  { frequency, type = 'sawtooth', volume = 0.3, detune = 7, lowpass = 1200, q = 0.8 }: { frequency: number; type?: OscillatorType; volume?: number; detune?: number; lowpass?: number; q?: number },
): LoopSynth {
  const { ctx, at, pitch } = voice;
  const filter = ctx.createBiquadFilter();
  filter.Q.value = q;
  filter.frequency.value = hz(lowpass * pitch);
  const gain = ctx.createGain();
  gain.gain.value = volume / 2;
  filter.connect(gain).connect(voice.out);
  const oscs = [-detune, detune].map((cents) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = hz(frequency * pitch);
    osc.detune.value = cents;
    osc.connect(filter);
    osc.start(at);
    return osc;
  });
  return {
    setPitch: (next, when) => {
      for (const osc of oscs) osc.frequency.setTargetAtTime(hz(frequency * next), when, 0.04);
      filter.frequency.setTargetAtTime(hz(lowpass * next), when, 0.06);
    },
    stop: (when) => {
      for (const osc of oscs) osc.stop(when);
    },
  };
}
