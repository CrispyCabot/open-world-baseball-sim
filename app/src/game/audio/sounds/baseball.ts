import type { LoopSynth } from '../LoopSynth.js';
import type { SoundLibrary } from '../SoundLibrary.js';
import type { SynthVoice } from '../SynthVoice.js';
import { click, envelope, noiseBurst, sweep, thump, whoosh } from '../synth.js';

type Formants = [number, number];

function hz(value: number): number {
  return Math.max(20, value);
}

/**
 * A buzzy sawtooth through two band-pass formants gliding from one vowel to another: a stylised voice for the umpire,
 * the vendors and the crowd, with no speech synthesis.
 */
function vowel(
  voice: SynthVoice,
  { from, to = from, start, end = start, length, volume = 0.3, attack = 0.02 }: { from: number; to?: number; start: Formants; end?: Formants; length: number; volume?: number; attack?: number },
): number {
  const { ctx, at, pitch } = voice;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(hz(from * pitch), at);
  osc.frequency.linearRampToValueAtTime(hz(to * pitch), at + attack + length);
  const { gain, end: stop } = envelope(voice, volume, attack, length * 0.45, length * 0.55);
  start.forEach((formant, n) => {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = n === 0 ? 5 : 9;
    filter.frequency.setValueAtTime(hz(formant * pitch), at);
    filter.frequency.linearRampToValueAtTime(hz((end[n] ?? formant) * pitch), at + attack + length);
    const level = ctx.createGain();
    level.gain.value = n === 0 ? 1 : 0.6;
    osc.connect(filter).connect(level).connect(gain);
  });
  osc.start(at);
  osc.stop(stop + 0.02);
  return stop - at;
}

function later(voice: SynthVoice, seconds: number): SynthVoice {
  return { ...voice, at: voice.at + seconds };
}

/** Decaying sines at inharmonic ratios: a ball ringing off a metal pole. */
function ring(voice: SynthVoice, partials: readonly [number, number, number][]): number {
  const { ctx, at, pitch } = voice;
  let last = 0;
  for (const [frequency, peak, decay] of partials) {
    const osc = ctx.createOscillator();
    osc.frequency.value = hz(frequency * pitch);
    const { gain, end } = envelope(voice, peak, 0.002, decay);
    osc.connect(gain);
    osc.start(at);
    osc.stop(end + 0.02);
    last = Math.max(last, end - at);
  }
  return last;
}

const DRAWBARS: readonly [number, number][] = [
  [1, 1],
  [2, 0.55],
  [3, 0.3],
  [4, 0.18],
];

/** A steady filtered tone held for `hold` seconds, for the scoreboard horn. */
function held(voice: SynthVoice, { frequency, type, volume, hold, lowpass }: { frequency: number; type: OscillatorType; volume: number; hold: number; lowpass: number }): number {
  const { ctx, at, pitch } = voice;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = hz(frequency * pitch);
  const filter = ctx.createBiquadFilter();
  filter.frequency.value = hz(lowpass * pitch);
  const { gain, end } = envelope(voice, volume, 0.04, 0.3, hold);
  osc.connect(filter).connect(gain);
  osc.start(at);
  osc.stop(end + 0.02);
  return end - at;
}

/** Ballpark organ notes as [midi note, start, length]: stacked sine drawbars, quick on and quick off like a tonewheel. */
function organ(voice: SynthVoice, notes: readonly [number, number, number][], volume: number): number {
  const { ctx, pitch } = voice;
  let last = 0;
  for (const [note, start, length] of notes) {
    const struck = later(voice, start);
    const { gain, end } = envelope(struck, volume, 0.012, 0.09, length);
    const base = 440 * 2 ** ((note - 69) / 12);
    for (const [ratio, level] of DRAWBARS) {
      const osc = ctx.createOscillator();
      osc.frequency.value = hz(base * ratio * pitch);
      const part = ctx.createGain();
      part.gain.value = level / DRAWBARS.length;
      osc.connect(part).connect(gain);
      osc.start(struck.at);
      osc.stop(end + 0.02);
    }
    last = Math.max(last, end - voice.at);
  }
  return last;
}

/** The stands' murmur: noise through a low and a high voice band, each swelling slowly on its own; pitch brightens both. */
function crowdBed(voice: SynthVoice): LoopSynth {
  const { ctx, at, pitch } = voice;
  const source = ctx.createBufferSource();
  source.buffer = voice.noise;
  source.loop = true;
  const bands: [number, number, number, number][] = [
    [420, 0.7, 0.5, 0.21],
    [1300, 1.1, 0.28, 0.33],
  ];
  const parts = bands.map(([frequency, q, level, rate]) => {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.value = hz(frequency * pitch);
    const swell = ctx.createGain();
    swell.gain.value = level;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = rate;
    const depth = ctx.createGain();
    depth.gain.value = level * 0.3;
    lfo.connect(depth).connect(swell.gain);
    source.connect(filter).connect(swell).connect(voice.out);
    lfo.start(at);
    return { filter, lfo, frequency };
  });
  source.start(at, Math.random() * voice.noise.duration);
  return {
    setPitch: (next, when) => {
      for (const { filter, frequency } of parts) filter.frequency.setTargetAtTime(hz(frequency * next), when, 0.4);
    },
    stop: (when) => {
      source.stop(when);
      for (const { lfo } of parts) lfo.stop(when);
    },
  };
}

/** Everything at the ballpark: the pitch, the bat, the ball, the gloves, the runners, the umpire, the crowd and the organ. */
export const library: SoundLibrary = {
  sounds: {
    'baseball.pitch': {
      bus: 'effects',
      range: 45,
      gapMs: 200,
      maxVoices: 1,
      vary: 0.05,
      play: (voice) => whoosh(voice, { length: 0.28, from: 260, to: 1100, volume: 0.75, q: 1 }),
    },
    'baseball.mitt': {
      bus: 'effects',
      range: 55,
      gapMs: 120,
      maxVoices: 2,
      vary: 0.04,
      play: (voice) =>
        Math.max(
          noiseBurst(voice, { frequency: 2300, q: 0.9, length: 0.028, volume: 0.7 }),
          noiseBurst(voice, { type: 'lowpass', frequency: 650, length: 0.07, volume: 0.315 }),
          thump(voice, { from: 230, to: 95, length: 0.09, volume: 0.294 }),
        ),
    },
    'baseball.swing': {
      bus: 'effects',
      range: 30,
      gapMs: 150,
      maxVoices: 2,
      vary: 0.06,
      play: (voice) => whoosh(voice, { length: 0.24, from: 240, to: 1500, volume: 0.9, q: 1.3 }),
    },
    'baseball.bat.barrel': {
      bus: 'effects',
      range: 110,
      gapMs: 100,
      maxVoices: 2,
      vary: 0.03,
      play: (voice) =>
        Math.max(
          noiseBurst(voice, { frequency: 2900, q: 0.7, length: 0.035, volume: 0.9 }),
          noiseBurst(voice, { frequency: 1250, q: 1.6, length: 0.07, volume: 0.63 }),
          click(voice, { frequency: 1700, length: 0.05, volume: 0.144, type: 'square' }),
          thump(voice, { from: 280, to: 130, length: 0.07, volume: 0.306 }),
        ),
    },
    'baseball.bat.crack': {
      bus: 'effects',
      range: 95,
      gapMs: 100,
      maxVoices: 2,
      vary: 0.04,
      play: (voice) =>
        Math.max(
          noiseBurst(voice, { frequency: 2000, q: 0.8, length: 0.04, volume: 0.702 }),
          noiseBurst(voice, { frequency: 900, q: 1.4, length: 0.075, volume: 0.468 }),
          thump(voice, { from: 230, to: 105, length: 0.09, volume: 0.296 }),
        ),
    },
    'baseball.bat.thunk': {
      bus: 'effects',
      range: 80,
      gapMs: 100,
      maxVoices: 2,
      vary: 0.05,
      play: (voice) =>
        Math.max(
          noiseBurst(voice, { type: 'lowpass', frequency: 750, length: 0.09, volume: 0.75 }),
          thump(voice, { from: 170, to: 72, length: 0.15, volume: 0.48 }),
          sweep(voice, { from: 330, to: 310, length: 0.14, volume: 0.06, type: 'triangle', attack: 0.004, lowpass: 1500 }),
        ),
    },
    'baseball.bat.tip': {
      bus: 'effects',
      range: 50,
      gapMs: 100,
      maxVoices: 2,
      vary: 0.05,
      play: (voice) => Math.max(click(voice, { frequency: 2600, length: 0.02, volume: 0.18 }), noiseBurst(voice, { frequency: 3600, q: 1, length: 0.02, volume: 0.5 })),
    },
    'baseball.bat.bunt': {
      bus: 'effects',
      range: 50,
      gapMs: 100,
      maxVoices: 2,
      vary: 0.05,
      play: (voice) =>
        Math.max(
          click(voice, { frequency: 900, length: 0.04, volume: 0.2 }),
          thump(voice, { from: 320, to: 180, length: 0.05, volume: 0.26 }),
          noiseBurst(voice, { frequency: 1500, q: 1.5, length: 0.03, volume: 0.45 }),
        ),
    },
    'baseball.ball.grass': {
      bus: 'effects',
      range: 40,
      gapMs: 50,
      vary: 0.08,
      play: (voice) => Math.max(noiseBurst(voice, { type: 'lowpass', frequency: 380, length: 0.07, volume: 0.6 }), thump(voice, { from: 110, to: 60, length: 0.08, volume: 0.24 })),
    },
    'baseball.ball.dirt': {
      bus: 'effects',
      range: 40,
      gapMs: 50,
      vary: 0.08,
      play: (voice) =>
        Math.max(
          noiseBurst(voice, { frequency: 1300, q: 0.9, length: 0.05, volume: 0.6 }),
          noiseBurst(voice, { type: 'lowpass', frequency: 500, length: 0.06, volume: 0.4 }),
          thump(voice, { from: 130, to: 70, length: 0.06, volume: 0.2 }),
        ),
    },
    'baseball.ball.wall': {
      bus: 'effects',
      range: 70,
      gapMs: 120,
      maxVoices: 2,
      vary: 0.05,
      play: (voice) =>
        Math.max(
          thump(voice, { from: 95, to: 45, length: 0.22, volume: 0.6 }),
          noiseBurst(voice, { type: 'lowpass', frequency: 700, length: 0.12, volume: 0.6 }),
          noiseBurst(voice, { frequency: 2000, q: 2, length: 0.03, volume: 0.3 }),
        ),
    },
    'baseball.ball.pole': {
      bus: 'effects',
      range: 90,
      gapMs: 300,
      maxVoices: 1,
      play: (voice) =>
        Math.max(
          ring(voice, [
            [1180, 0.12, 0.9],
            [1870, 0.09, 0.6],
            [2730, 0.07, 0.4],
            [3950, 0.05, 0.25],
          ]),
          click(voice, { frequency: 3000, length: 0.015, volume: 0.15 }),
        ),
    },
    'baseball.glove': {
      bus: 'effects',
      range: 50,
      gapMs: 80,
      vary: 0.05,
      play: (voice) => Math.max(thump(voice, { from: 170, to: 80, length: 0.08, volume: 0.36 }), noiseBurst(voice, { frequency: 1800, q: 1, length: 0.022, volume: 0.7 })),
    },
    'baseball.glove.base': {
      bus: 'effects',
      range: 55,
      gapMs: 80,
      vary: 0.04,
      play: (voice) => Math.max(thump(voice, { from: 210, to: 90, length: 0.07, volume: 0.3 }), noiseBurst(voice, { frequency: 2600, q: 1.2, length: 0.022, volume: 0.637 })),
    },
    'baseball.throw': {
      bus: 'effects',
      range: 40,
      gapMs: 120,
      maxVoices: 2,
      vary: 0.06,
      play: (voice) => whoosh(voice, { length: 0.18, from: 500, to: 2100, volume: 0.75, q: 1.2 }),
    },
    'baseball.dive': {
      bus: 'effects',
      range: 45,
      gapMs: 150,
      maxVoices: 2,
      vary: 0.06,
      play: (voice) =>
        Math.max(thump(voice, { from: 120, to: 45, length: 0.2, volume: 0.358 }), noiseBurst(voice, { type: 'lowpass', frequency: 900, to: 300, length: 0.3, volume: 0.39 })),
    },
    'baseball.step': {
      bus: 'effects',
      range: 35,
      gapMs: 40,
      maxVoices: 4,
      vary: 0.15,
      play: (voice) =>
        Math.max(
          noiseBurst(voice, { frequency: 700, q: 1.2, length: 0.045, volume: 0.45 }),
          noiseBurst(voice, { frequency: 3000, q: 2, length: 0.015, volume: 0.2 }),
          thump(voice, { from: 90, to: 60, length: 0.04, volume: 0.12 }),
        ),
    },
    'baseball.slide': {
      bus: 'effects',
      range: 45,
      gapMs: 200,
      maxVoices: 2,
      vary: 0.06,
      play: (voice) =>
        Math.max(noiseBurst(voice, { frequency: 1600, to: 500, q: 0.8, attack: 0.03, length: 0.45, volume: 0.9 }), thump(voice, { from: 100, to: 50, length: 0.15, volume: 0.3 })),
    },
    'baseball.hitByPitch': {
      bus: 'effects',
      range: 45,
      gapMs: 200,
      maxVoices: 1,
      play: (voice) => Math.max(thump(voice, { from: 150, to: 70, length: 0.12, volume: 0.5 }), noiseBurst(voice, { type: 'lowpass', frequency: 500, length: 0.06, volume: 0.4 })),
    },
    'baseball.ump.strike': {
      bus: 'effects',
      range: 60,
      gapMs: 300,
      maxVoices: 1,
      play: (voice) => {
        noiseBurst(voice, { type: 'highpass', frequency: 4500, length: 0.07, volume: 0.35 });
        const body = later(voice, 0.07);
        vowel(body, { from: 150, to: 175, start: [500, 1300], end: [700, 1150], length: 0.06, volume: 0.22, attack: 0.01 });
        const rise = vowel(later(body, 0.07), { from: 185, to: 125, start: [760, 1150], end: [330, 2250], length: 0.3, volume: 0.26 });
        noiseBurst(later(body, 0.07 + rise), { frequency: 2200, q: 1.5, length: 0.025, volume: 0.4 });
        return 0.14 + rise + 0.03;
      },
    },
    'baseball.ump.ball': {
      bus: 'effects',
      range: 60,
      gapMs: 300,
      maxVoices: 1,
      play: (voice) => {
        thump(voice, { from: 220, to: 150, length: 0.03, volume: 0.27 });
        return 0.02 + vowel(later(voice, 0.02), { from: 140, to: 112, start: [620, 1000], end: [520, 850], length: 0.26, volume: 0.36 });
      },
    },
    'baseball.ump.out': {
      bus: 'effects',
      range: 60,
      gapMs: 300,
      maxVoices: 1,
      play: (voice) => {
        const say = vowel(voice, { from: 175, to: 120, start: [760, 1250], end: [380, 850], length: 0.3, volume: 0.442 });
        noiseBurst(later(voice, say), { frequency: 3200, q: 1.4, length: 0.025, volume: 0.765 });
        return say + 0.03;
      },
    },
    'baseball.ump.safe': {
      bus: 'effects',
      range: 60,
      gapMs: 300,
      maxVoices: 1,
      play: (voice) => {
        noiseBurst(voice, { type: 'highpass', frequency: 5000, length: 0.1, volume: 0.35 });
        const say = vowel(later(voice, 0.09), { from: 165, to: 122, start: [560, 1850], end: [360, 2300], length: 0.3, volume: 0.24 });
        noiseBurst(later(voice, 0.09 + say), { type: 'highpass', frequency: 2500, length: 0.09, volume: 0.2 });
        return 0.09 + say + 0.1;
      },
    },
    'baseball.crowd.cheer': {
      bus: 'ambience',
      range: 220,
      gapMs: 600,
      maxVoices: 2,
      vary: 0.04,
      play: (voice) =>
        Math.max(
          noiseBurst(voice, { frequency: 900, to: 1300, q: 0.6, attack: 0.25, length: 2.2, volume: 0.9 }),
          noiseBurst(voice, { frequency: 2400, to: 3000, q: 1.3, attack: 0.18, length: 1.5, volume: 0.45 }),
        ),
    },
    'baseball.crowd.roar': {
      bus: 'ambience',
      range: 240,
      gapMs: 1500,
      maxVoices: 1,
      play: (voice) =>
        Math.max(
          noiseBurst(voice, { frequency: 700, to: 1200, q: 0.5, attack: 0.35, length: 4, volume: 1 }),
          noiseBurst(voice, { frequency: 2200, to: 2900, q: 1.1, attack: 0.3, length: 3, volume: 0.55 }),
          noiseBurst(later(voice, 0.6), { frequency: 1500, q: 0.8, attack: 0.4, length: 3.2, volume: 0.6 }),
        ),
    },
    'baseball.crowd.groan': {
      bus: 'ambience',
      range: 220,
      gapMs: 800,
      maxVoices: 1,
      play: (voice) =>
        Math.max(
          noiseBurst(voice, { frequency: 760, to: 360, q: 1.4, attack: 0.2, length: 1.5, volume: 0.9 }),
          sweep(voice, { from: 210, to: 140, length: 1.2, volume: 0.05, type: 'sawtooth', attack: 0.2, lowpass: 700 }),
          sweep(voice, { from: 236, to: 158, length: 1.3, volume: 0.04, type: 'sawtooth', attack: 0.25, lowpass: 700 }),
        ),
    },
    'baseball.vendor': {
      bus: 'ambience',
      range: 30,
      gapMs: 2000,
      maxVoices: 1,
      vary: 0.08,
      play: (voice) => {
        const hey = vowel(voice, { from: 210, to: 245, start: [560, 1800], end: [400, 2200], length: 0.18, volume: 0.256 });
        return hey + 0.1 + vowel(later(voice, hey + 0.1), { from: 260, to: 190, start: [600, 950], end: [520, 850], length: 0.32, volume: 0.256 });
      },
    },
    'baseball.organ.start': {
      bus: 'ambience',
      range: 260,
      gapMs: 2000,
      maxVoices: 1,
      play: (voice) =>
        organ(
          voice,
          [
            [72, 0, 0.12],
            [76, 0.16, 0.12],
            [79, 0.32, 0.12],
            [72, 0.5, 0.6],
            [76, 0.5, 0.6],
            [79, 0.5, 0.6],
            [84, 0.5, 0.6],
          ],
          0.12,
        ),
    },
    'baseball.organ.inning': {
      bus: 'ambience',
      range: 260,
      gapMs: 2000,
      maxVoices: 1,
      play: (voice) =>
        organ(
          voice,
          [
            [67, 0, 0.1],
            [72, 0.14, 0.1],
            [76, 0.28, 0.1],
            [79, 0.42, 0.18],
            [76, 0.7, 0.1],
            [79, 0.84, 0.45],
          ],
          0.36,
        ),
    },
    'baseball.organ.up': {
      bus: 'ambience',
      range: 260,
      gapMs: 2000,
      maxVoices: 1,
      play: (voice) =>
        organ(
          voice,
          [
            [72, 0, 0.08],
            [72, 0.13, 0.08],
            [72, 0.26, 0.08],
            [76, 0.4, 0.08],
            [79, 0.54, 0.35],
            [84, 0.54, 0.35],
          ],
          0.24,
        ),
    },
    'baseball.horn': {
      bus: 'ambience',
      range: 300,
      gapMs: 3000,
      maxVoices: 1,
      play: (voice) =>
        Math.max(
          held(voice, { frequency: 311, type: 'sawtooth', volume: 0.12, hold: 1.3, lowpass: 1300 }),
          held(voice, { frequency: 370, type: 'sawtooth', volume: 0.1, hold: 1.3, lowpass: 1300 }),
          held(voice, { frequency: 155.5, type: 'square', volume: 0.08, hold: 1.3, lowpass: 800 }),
        ),
    },
  },
  loops: {
    'baseball.crowd': { bus: 'ambience', range: 220, build: crowdBed },
  },
};
