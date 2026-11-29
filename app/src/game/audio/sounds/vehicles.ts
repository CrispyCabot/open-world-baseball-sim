import type { LoopSynth } from '../LoopSynth.js';
import type { SoundLibrary } from '../SoundLibrary.js';
import type { SynthVoice } from '../SynthVoice.js';
import { chime, click, envelope, noiseBurst, sweep, thump } from '../synth.js';

function hz(value: number): number {
  return Math.max(20, value);
}

function later(voice: SynthVoice, seconds: number): SynthVoice {
  return { ...voice, at: voice.at + seconds };
}

function connect(from: AudioNode, into: AudioNode | AudioParam) {
  if ('value' in into) from.connect(into);
  else from.connect(into);
}

function noiseSource(voice: SynthVoice, into: AudioNode): AudioBufferSourceNode {
  const source = voice.ctx.createBufferSource();
  source.buffer = voice.noise;
  source.loop = true;
  source.connect(into);
  source.start(voice.at, Math.random() * voice.noise.duration);
  return source;
}

function oscillator(voice: SynthVoice, type: OscillatorType, frequency: number, into: AudioNode | AudioParam): OscillatorNode {
  const osc = voice.ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = hz(frequency);
  connect(osc, into);
  osc.start(voice.at);
  return osc;
}

function gainNode(voice: SynthVoice, value: number, into: AudioNode | AudioParam): GainNode {
  const gain = voice.ctx.createGain();
  gain.gain.value = value;
  connect(gain, into);
  return gain;
}

function filterNode(voice: SynthVoice, type: BiquadFilterType, frequency: number, q: number, into: AudioNode): BiquadFilterNode {
  const filter = voice.ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = hz(frequency);
  filter.Q.value = q;
  filter.connect(into);
  return filter;
}

/** Struck metal: sines at unrelated frequencies, each dying away on its own. */
function ring(voice: SynthVoice, partials: readonly (readonly [frequency: number, decay: number, volume: number])[]): number {
  let last = 0;
  for (const [frequency, decay, volume] of partials) {
    const { gain, end } = envelope(voice, volume, 0.002, decay);
    const osc = oscillator(voice, 'sine', frequency * voice.pitch, gain);
    osc.stop(end + 0.02);
    last = Math.max(last, end - voice.at);
  }
  return last;
}

/** A tone chopped on and off `rate` times a second: a starter motor cranking, a taser's buzz. */
function buzz(voice: SynthVoice, { frequency, rate, length, volume, type = 'sawtooth', lowpass = 1500, depth = 0.5 }: { frequency: number; rate: number; length: number; volume: number; type?: OscillatorType; lowpass?: number; depth?: number }): number {
  const { gain, end } = envelope(voice, volume, 0.01, 0.08, length);
  const chop = gainNode(voice, 1 - depth, gain);
  const filter = filterNode(voice, 'lowpass', lowpass * voice.pitch, 0.8, chop);
  const osc = oscillator(voice, type, frequency * voice.pitch, filter);
  const lfo = oscillator(voice, 'square', rate, gainNode(voice, depth, chop.gain));
  osc.stop(end + 0.02);
  lfo.stop(end + 0.02);
  return end - voice.at;
}

/** An engine blipped through `revs`: [Hz, seconds to get there] after starting at `from`. */
function rev(voice: SynthVoice, { from, revs, volume, lowpass = 6 }: { from: number; revs: readonly (readonly [number, number])[]; volume: number; lowpass?: number }): number {
  const length = revs.reduce((sum, [, seconds]) => sum + seconds, 0);
  const { gain, end } = envelope(voice, volume, 0.03, 0.25, Math.max(0, length - 0.15));
  const filter = filterNode(voice, 'lowpass', from * lowpass * voice.pitch, 0.9, gain);
  const main = oscillator(voice, 'sawtooth', from * voice.pitch, filter);
  const sub = oscillator(voice, 'triangle', (from / 2) * voice.pitch, gainNode(voice, 0.6, filter));
  main.frequency.setValueAtTime(hz(from * voice.pitch), voice.at);
  sub.frequency.setValueAtTime(hz((from / 2) * voice.pitch), voice.at);
  filter.frequency.setValueAtTime(hz(from * lowpass * voice.pitch), voice.at);
  let at = voice.at;
  for (const [frequency, seconds] of revs) {
    at += seconds;
    const f = hz(frequency * voice.pitch);
    main.frequency.exponentialRampToValueAtTime(f, at);
    sub.frequency.exponentialRampToValueAtTime(hz(f / 2), at);
    filter.frequency.exponentialRampToValueAtTime(hz(f * lowpass), at);
  }
  main.stop(end + 0.02);
  sub.stop(end + 0.02);
  return end - voice.at;
}

function beep(voice: SynthVoice, frequency: number, hold: number, volume: number): number {
  const { gain, end } = envelope(voice, volume, 0.01, 0.05, hold);
  oscillator(voice, 'square', frequency * voice.pitch, filterNode(voice, 'lowpass', 2400, 0.7, gain)).stop(end + 0.02);
  return end - voice.at;
}

/** Glass and bits landing over the half second after a hard hit. */
function debris(voice: SynthVoice, pieces: number): number {
  let last = 0;
  for (let n = 0; n < pieces; n++) {
    const at = later(voice, 0.04 + Math.random() * 0.55);
    const glass = Math.random() < 0.5;
    const length = glass
      ? noiseBurst(at, { frequency: 4500 + Math.random() * 2500, q: 7, length: 0.05 + Math.random() * 0.06, volume: 0.9 })
      : noiseBurst(at, { frequency: 900 + Math.random() * 900, q: 3, length: 0.04, volume: 0.6 });
    last = Math.max(last, at.at - voice.at + length);
  }
  return last;
}

function ratchet(voice: SynthVoice, clicks: number, gap: number, volume: number): number {
  let last = 0;
  for (let n = 0; n < clicks; n++) {
    const at = later(voice, n * gap);
    last = Math.max(last, n * gap + Math.max(noiseBurst(at, { frequency: 3800, q: 5, length: 0.014, volume }), click(at, { frequency: 2600, length: 0.012, volume: volume * 0.12 })));
  }
  return last;
}

/**
 * A running engine: the main wave at the firing note, a sub an octave down, a throb at the sub's rate that makes it
 * lumpy, and band-passed rasp. Pitch moves all of it and opens the filter more slowly, so revs brighten it.
 */
function engineLoop(
  voice: SynthVoice,
  { base, wave = 'sawtooth', sub = 0.5, throb = 0.3, rasp = 0, lowpass = 600, volume = 0.3 }: { base: number; wave?: OscillatorType; sub?: number; throb?: number; rasp?: number; lowpass?: number; volume?: number },
): LoopSynth {
  const bright = (pitch: number) => lowpass * pitch ** 0.75;
  const level = gainNode(voice, volume, voice.out);
  const amp = gainNode(voice, 1 - throb, level);
  const tone = filterNode(voice, 'lowpass', bright(voice.pitch), 0.9, amp);
  const main = oscillator(voice, wave, base * voice.pitch, tone);
  const low = oscillator(voice, 'triangle', (base / 2) * voice.pitch, gainNode(voice, sub, tone));
  const pulse = oscillator(voice, 'sine', (base / 2) * voice.pitch, gainNode(voice, throb, amp.gain));
  const sources: AudioScheduledSourceNode[] = [main, low, pulse];
  let grit: BiquadFilterNode | null = null;
  if (rasp > 0) {
    grit = filterNode(voice, 'bandpass', base * 7 * voice.pitch, 1.6, gainNode(voice, rasp, amp));
    sources.push(noiseSource(voice, grit));
  }
  return {
    setPitch: (pitch, when) => {
      main.frequency.setTargetAtTime(hz(base * pitch), when, 0.03);
      low.frequency.setTargetAtTime(hz((base / 2) * pitch), when, 0.03);
      pulse.frequency.setTargetAtTime(hz((base / 2) * pitch), when, 0.03);
      tone.frequency.setTargetAtTime(hz(bright(pitch)), when, 0.05);
      grit?.frequency.setTargetAtTime(hz(base * 7 * pitch), when, 0.05);
    },
    stop: (when) => {
      for (const source of sources) source.stop(when);
    },
  };
}

function squealLoop(voice: SynthVoice): LoopSynth {
  const high = filterNode(voice, 'bandpass', 1900 * voice.pitch, 9, gainNode(voice, 2.2, voice.out));
  const higher = filterNode(voice, 'bandpass', 2900 * voice.pitch, 12, gainNode(voice, 1.4, voice.out));
  const noise = noiseSource(voice, high);
  noise.connect(higher);
  const whine = oscillator(voice, 'sine', 1500 * voice.pitch, gainNode(voice, 0.03, voice.out));
  const wobble = oscillator(voice, 'sine', 6.5, gainNode(voice, 35, whine.frequency));
  return {
    setPitch: (pitch, when) => {
      high.frequency.setTargetAtTime(1900 * pitch, when, 0.06);
      higher.frequency.setTargetAtTime(2900 * pitch, when, 0.06);
      whine.frequency.setTargetAtTime(1500 * pitch, when, 0.06);
    },
    stop: (when) => {
      noise.stop(when);
      whine.stop(when);
      wobble.stop(when);
    },
  };
}

/** A wail sweeping up and down between two notes; each car gets its own sweep rate so two never lock together. */
function sirenLoop(voice: SynthVoice): LoopSynth {
  const centre = 950;
  const depth = 330;
  const filter = filterNode(voice, 'lowpass', 2600, 0.7, gainNode(voice, 0.5, voice.out));
  const tone = oscillator(voice, 'sawtooth', centre * voice.pitch, filter);
  const swing = gainNode(voice, depth * voice.pitch, tone.frequency);
  const lfo = oscillator(voice, 'triangle', 0.19 + Math.random() * 0.06, swing);
  return {
    setPitch: (pitch, when) => {
      tone.frequency.setTargetAtTime(centre * pitch, when, 0.05);
      swing.gain.setTargetAtTime(depth * pitch, when, 0.05);
    },
    stop: (when) => {
      tone.stop(when);
      lfo.stop(when);
    },
  };
}

/** A roar under crackles: two square waves at unrelated rates gate the crackle into an uneven pattern. */
function fireLoop(voice: SynthVoice): LoopSynth {
  const roar = filterNode(voice, 'lowpass', 500 * voice.pitch, 0.7, gainNode(voice, 0.9, voice.out));
  const gate = gainNode(voice, 0, voice.out);
  const crackle = filterNode(voice, 'bandpass', 2600 * voice.pitch, 1.2, gate);
  const sources: AudioScheduledSourceNode[] = [noiseSource(voice, roar), noiseSource(voice, crackle)];
  for (const [rate, amount] of [
    [7.3, 0.45],
    [11.7, 0.45],
  ] as const) {
    sources.push(oscillator(voice, 'square', rate, gainNode(voice, amount, gate.gain)));
  }
  return {
    setPitch: (pitch, when) => {
      roar.frequency.setTargetAtTime(500 * pitch, when, 0.1);
      crackle.frequency.setTargetAtTime(2600 * pitch, when, 0.1);
    },
    stop: (when) => {
      for (const source of sources) source.stop(when);
    },
  };
}

function boostLoop(voice: SynthVoice): LoopSynth {
  const rumble = filterNode(voice, 'lowpass', 700 * voice.pitch, 1, gainNode(voice, 1.1, voice.out));
  const hiss = filterNode(voice, 'bandpass', 1700 * voice.pitch, 1.4, gainNode(voice, 0.8, voice.out));
  const noise = noiseSource(voice, rumble);
  noise.connect(hiss);
  const drone = oscillator(voice, 'sawtooth', 95 * voice.pitch, filterNode(voice, 'lowpass', 420, 0.8, gainNode(voice, 0.08, voice.out)));
  return {
    setPitch: (pitch, when) => {
      rumble.frequency.setTargetAtTime(700 * pitch, when, 0.08);
      hiss.frequency.setTargetAtTime(1700 * pitch, when, 0.08);
      drone.frequency.setTargetAtTime(95 * pitch, when, 0.08);
    },
    stop: (when) => {
      noise.stop(when);
      drone.stop(when);
    },
  };
}

/** Distant engines and tyres on tarmac, one bed for all the traffic near the player. */
function trafficLoop(voice: SynthVoice): LoopSynth {
  const tyres = filterNode(voice, 'lowpass', 280 * voice.pitch, 0.6, gainNode(voice, 1, voice.out));
  const noise = noiseSource(voice, tyres);
  const hum = oscillator(voice, 'sawtooth', 44 * voice.pitch, filterNode(voice, 'lowpass', 200, 0.7, gainNode(voice, 0.1, voice.out)));
  return {
    setPitch: (pitch, when) => {
      tyres.frequency.setTargetAtTime(280 * pitch, when, 0.2);
      hum.frequency.setTargetAtTime(44 * pitch, when, 0.2);
    },
    stop: (when) => {
      noise.stop(when);
      hum.stop(when);
    },
  };
}

function hit(voice: SynthVoice, heavy: boolean): number {
  return Math.max(
    thump(voice, { from: heavy ? 110 : 130, to: 42, length: heavy ? 0.45 : 0.32, volume: 0.6 }),
    noiseBurst(voice, { frequency: 1100, to: 260, q: 0.8, length: heavy ? 0.4 : 0.28, volume: 1.3 }),
    noiseBurst(later(voice, 0.015), { type: 'highpass', frequency: 2500, length: 0.08, volume: 0.35 }),
    ring(later(voice, 0.01), [
      [372, 0.35, 0.05],
      [589, 0.28, 0.04],
      [911, 0.2, 0.03],
    ]),
  );
}

/**
 * The player's car (one engine character per kind, start and stop, doors, shifts, squeal, boost, reverse beep), crashes,
 * traffic and police. Crime cues that tell the player something are on the ui bus, since a crime screen opens with them.
 */
export const library: SoundLibrary = {
  sounds: {
    'vehicles.start': {
      volume: 0.7,
      bus: 'effects',
      gapMs: 500,
      maxVoices: 1,
      play: (voice) => {
        const crank = buzz(voice, { frequency: 165, rate: 11, length: 0.55, volume: 0.16, lowpass: 1100, depth: 0.45 });
        const caught = later(voice, 0.6);
        return Math.max(crank, 0.6 + rev(caught, { from: 45, revs: [[125, 0.16], [62, 0.45]], volume: 0.3 }), 0.6 + thump(caught, { from: 90, to: 45, length: 0.2, volume: 0.25 }));
      },
    },
    'vehicles.stop': {
      bus: 'effects',
      gapMs: 500,
      maxVoices: 1,
      play: (voice) => Math.max(sweep(voice, { from: 62, to: 22, length: 0.55, volume: 0.22, type: 'sawtooth', lowpass: 380 }), thump(later(voice, 0.35), { from: 70, to: 40, length: 0.2, volume: 0.2 }) + 0.35),
    },
    'vehicles.doorOpen': {
      bus: 'effects',
      vary: 0.04,
      gapMs: 150,
      maxVoices: 2,
      play: (voice) =>
        Math.max(
          click(voice, { frequency: 2200, length: 0.02, volume: 0.14 }),
          noiseBurst(voice, { frequency: 1800, q: 3, length: 0.05, volume: 0.6 }),
          thump(later(voice, 0.05), { from: 320, to: 200, length: 0.07, volume: 0.14 }) + 0.05,
        ),
    },
    'vehicles.doorClose': {
      volume: 0.7,
      bus: 'effects',
      vary: 0.04,
      gapMs: 150,
      maxVoices: 2,
      play: (voice) =>
        Math.max(
          thump(voice, { from: 115, to: 55, length: 0.22, volume: 0.5 }),
          noiseBurst(voice, { type: 'lowpass', frequency: 900, length: 0.12, volume: 0.5 }),
          click(later(voice, 0.02), { frequency: 1800, length: 0.02, volume: 0.12 }) + 0.02,
        ),
    },
    'vehicles.shift': {
      bus: 'effects',
      vary: 0.05,
      gapMs: 250,
      maxVoices: 1,
      play: (voice) => Math.max(thump(voice, { from: 140, to: 80, length: 0.07, volume: 0.22 }), click(voice, { frequency: 700, length: 0.03, volume: 0.08 })),
    },
    'vehicles.reverseBeep': {
      bus: 'effects',
      range: 50,
      gapMs: 600,
      maxVoices: 1,
      play: (voice) => beep(voice, 1040, 0.3, 0.1),
    },
    'vehicles.lights': {
      bus: 'effects',
      gapMs: 120,
      maxVoices: 1,
      play: (voice) => Math.max(click(voice, { frequency: 2500, length: 0.022, volume: 0.13 }), click(later(voice, 0.03), { frequency: 1700, length: 0.025, volume: 0.1 }) + 0.03),
    },
    'vehicles.bump': {
      bus: 'effects',
      range: 70,
      vary: 0.08,
      gapMs: 110,
      play: (voice) => Math.max(thump(voice, { from: 170, to: 70, length: 0.15, volume: 0.45 }), noiseBurst(voice, { type: 'lowpass', frequency: 1300, length: 0.08, volume: 0.55 })),
    },
    'vehicles.crash': {
      volume: 0.85,
      bus: 'effects',
      range: 110,
      vary: 0.06,
      gapMs: 140,
      play: (voice) => Math.max(hit(voice, false), debris(voice, 3)),
    },
    'vehicles.crashHeavy': {
      volume: 0.85,
      bus: 'effects',
      range: 150,
      vary: 0.05,
      gapMs: 200,
      maxVoices: 2,
      play: (voice) => Math.max(hit(voice, true), debris(voice, 9)),
    },
    'vehicles.scrape': {
      bus: 'effects',
      range: 60,
      vary: 0.1,
      gapMs: 100,
      play: (voice) =>
        Math.max(noiseBurst(voice, { frequency: 2300, to: 1500, q: 2.5, attack: 0.03, length: 0.15, volume: 1.1 }), noiseBurst(voice, { frequency: 650, q: 1.5, attack: 0.03, length: 0.12, volume: 0.6 })),
    },
    'vehicles.explosion': {
      volume: 0.55,
      bus: 'effects',
      range: 240,
      vary: 0.06,
      gapMs: 120,
      maxVoices: 2,
      play: (voice) =>
        Math.max(
          thump(voice, { from: 75, to: 26, length: 1.3, volume: 0.7 }),
          noiseBurst(voice, { type: 'lowpass', frequency: 1600, to: 180, length: 1.7, volume: 1.4 }),
          noiseBurst(voice, { type: 'highpass', frequency: 1800, length: 0.12, volume: 0.45 }),
          debris(later(voice, 0.3), 8) + 0.3,
        ),
    },
    'police.gunshot': {
      volume: 0.8,
      bus: 'effects',
      range: 170,
      vary: 0.04,
      gapMs: 60,
      play: (voice) =>
        Math.max(
          noiseBurst(voice, { type: 'highpass', frequency: 1500, length: 0.05, volume: 0.8 }),
          noiseBurst(voice, { frequency: 700, q: 0.8, length: 0.22, volume: 1 }),
          thump(voice, { from: 190, to: 60, length: 0.12, volume: 0.45 }),
          noiseBurst(later(voice, 0.03), { type: 'lowpass', frequency: 600, to: 250, attack: 0.02, length: 0.5, volume: 0.45 }) + 0.03,
        ),
    },
    'police.bulletHit': {
      bus: 'effects',
      range: 70,
      vary: 0.12,
      gapMs: 60,
      play: (voice) =>
        Math.max(
          ring(voice, [
            [1870, 0.18, 0.07],
            [2930, 0.12, 0.05],
          ]),
          thump(voice, { from: 260, to: 120, length: 0.08, volume: 0.3 }),
          noiseBurst(voice, { type: 'highpass', frequency: 3000, length: 0.03, volume: 0.4 }),
        ),
    },
    'police.taser': {
      bus: 'effects',
      gapMs: 500,
      maxVoices: 1,
      play: (voice) =>
        Math.max(
          buzz(voice, { frequency: 88, rate: 23, length: 0.8, volume: 0.2, lowpass: 2600, depth: 0.5 }),
          noiseBurst(voice, { frequency: 3500, q: 2, attack: 0.005, length: 0.85, volume: 0.6 }),
          click(voice, { frequency: 3200, length: 0.03, volume: 0.15 }),
        ),
    },
    'police.cuffs': {
      bus: 'ui',
      gapMs: 500,
      maxVoices: 1,
      play: (voice) => {
        ratchet(voice, 6, 0.035, 0.6);
        const second = later(voice, 0.45);
        ratchet(second, 5, 0.035, 0.6);
        return 0.65 + ring(later(voice, 0.65), [
          [2210, 0.16, 0.05],
          [3390, 0.1, 0.035],
        ]);
      },
    },
    'police.cellDoor': {
      volume: 0.6,
      bus: 'ui',
      gapMs: 500,
      maxVoices: 1,
      play: (voice) =>
        Math.max(
          thump(voice, { from: 95, to: 45, length: 0.5, volume: 0.45 }),
          noiseBurst(voice, { type: 'lowpass', frequency: 1800, length: 0.22, volume: 0.6 }),
          ring(voice, [
            [181, 1.3, 0.05],
            [287, 1.1, 0.045],
            [431, 0.9, 0.04],
            [622, 0.7, 0.03],
            [866, 0.5, 0.025],
          ]),
          noiseBurst(later(voice, 0.09), { frequency: 1300, q: 2, length: 0.05, volume: 0.4 }) + 0.09,
          noiseBurst(later(voice, 0.17), { frequency: 1200, q: 2, length: 0.05, volume: 0.3 }) + 0.17,
        ),
    },
    'police.cellOpen': {
      bus: 'ui',
      gapMs: 500,
      maxVoices: 1,
      play: (voice) =>
        Math.max(
          thump(voice, { from: 210, to: 120, length: 0.1, volume: 0.25 }),
          click(voice, { frequency: 1500, length: 0.03, volume: 0.1 }),
          noiseBurst(later(voice, 0.1), { frequency: 550, to: 900, q: 1.5, attack: 0.3, length: 0.6, volume: 0.6 }) + 0.1,
          ring(later(voice, 0.95), [
            [287, 0.6, 0.03],
            [431, 0.45, 0.025],
          ]) + 0.95,
        ),
    },
    'police.coolOff': {
      bus: 'ui',
      gapMs: 400,
      maxVoices: 1,
      play: (voice) => chime(voice, { notes: [784, 659.25], gap: 0.13, length: 0.4, volume: 0.11, shimmer: 0.15 }),
    },
    'police.getaway': {
      bus: 'ui',
      gapMs: 400,
      maxVoices: 1,
      play: (voice) => chime(voice, { notes: [587.33, 880, 739.99], gap: 0.11, length: 0.45, volume: 0.12, shimmer: 0.2 }),
    },
    'police.clear': {
      bus: 'ui',
      gapMs: 400,
      maxVoices: 1,
      play: (voice) => chime(voice, { notes: [523.25, 659.25, 784, 1046.5], gap: 0.085, length: 0.7, volume: 0.12, shimmer: 0.3 }),
    },
    'vehicles.showroomRev': {
      bus: 'ui',
      gapMs: 800,
      maxVoices: 1,
      play: (voice) =>
        Math.max(
          rev(voice, { from: 48, revs: [[105, 0.14], [52, 0.3]], volume: 0.16 }),
          0.5 +
            rev(later(voice, 0.5), {
              from: 50,
              revs: [
                [175, 0.4],
                [170, 0.15],
                [55, 0.7],
              ],
              volume: 0.2,
            }),
        ),
    },
    'vehicles.wrench': {
      bus: 'ui',
      gapMs: 600,
      maxVoices: 1,
      play: (voice) =>
        Math.max(
          ring(voice, [
            [1250, 0.22, 0.06],
            [1975, 0.16, 0.045],
            [2840, 0.1, 0.03],
          ]),
          click(voice, { frequency: 2000, length: 0.02, volume: 0.1 }),
          ratchet(later(voice, 0.2), 6, 0.045, 0.45) + 0.2,
          ring(later(voice, 0.58), [
            [905, 0.28, 0.06],
            [1432, 0.2, 0.045],
            [2106, 0.12, 0.03],
          ]) + 0.58,
        ),
    },
  },
  loops: {
    'vehicles.engine.sedan': { bus: 'effects', build: (voice) => engineLoop(voice, { base: 52, sub: 0.5, throb: 0.25, lowpass: 600, volume: 0.2 }) },
    'vehicles.engine.suv': { bus: 'effects', build: (voice) => engineLoop(voice, { base: 46, sub: 0.6, throb: 0.3, lowpass: 520, volume: 0.21 }) },
    'vehicles.engine.pickup': { bus: 'effects', build: (voice) => engineLoop(voice, { base: 40, sub: 0.7, throb: 0.42, lowpass: 520, volume: 0.22 }) },
    'vehicles.engine.boxTruck': { bus: 'effects', build: (voice) => engineLoop(voice, { base: 34, wave: 'square', sub: 0.7, throb: 0.35, rasp: 0.5, lowpass: 380, volume: 0.2 }) },
    'vehicles.engine.bus': { bus: 'effects', build: (voice) => engineLoop(voice, { base: 30, wave: 'square', sub: 0.8, throb: 0.35, rasp: 0.45, lowpass: 360, volume: 0.21 }) },
    'vehicles.engine.semi': { bus: 'effects', build: (voice) => engineLoop(voice, { base: 24, wave: 'square', sub: 0.9, throb: 0.45, rasp: 0.6, lowpass: 300, volume: 0.24 }) },
    'vehicles.engine.superCar': { bus: 'effects', build: (voice) => engineLoop(voice, { base: 78, sub: 0.3, throb: 0.15, rasp: 1.2, lowpass: 1500, volume: 0.19 }) },
    'vehicles.squeal': { bus: 'effects', build: squealLoop, volume: 0.6 },
    'vehicles.boost': { bus: 'effects', build: boostLoop, volume: 0.5 },
    'vehicles.traffic': { bus: 'ambience', range: 90, build: trafficLoop, volume: 0.4 },
    'vehicles.fire': { bus: 'effects', range: 60, build: fireLoop, volume: 0.35 },
    'police.siren': { bus: 'effects', range: 170, build: sirenLoop, volume: 0.35 },
  },
};
