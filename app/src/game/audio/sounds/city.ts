import type { LoopSynth } from '../LoopSynth.js';
import type { SoundDefinition } from '../SoundDefinition.js';
import type { SoundLibrary } from '../SoundLibrary.js';
import type { SynthVoice } from '../SynthVoice.js';
import { chime, click, envelope, noiseBurst, noiseLoop, sweep, thump, toneLoop, whoosh } from '../synth.js';

const later = (voice: SynthVoice, seconds: number): SynthVoice => ({ ...voice, at: voice.at + seconds });

/** Struck metal: sines at inharmonic ratios, each higher one quieter and shorter. */
function ring(voice: SynthVoice, { frequency, ratios, length, volume }: { frequency: number; ratios: readonly number[]; length: number; volume: number }): number {
  let last = 0;
  ratios.forEach((ratio, index) => {
    const osc = voice.ctx.createOscillator();
    osc.frequency.value = frequency * ratio * voice.pitch;
    const { gain, end } = envelope(voice, volume / (index + 1), 0.002, length / (1 + index * 0.6));
    osc.connect(gain);
    osc.start(voice.at);
    osc.stop(end + 0.02);
    last = Math.max(last, end - voice.at);
  });
  return last;
}

/** Filtered noise held at a level for `hold` seconds: a motor's rumble, a clipper's hiss. */
function bed(
  voice: SynthVoice,
  { type = 'lowpass', frequency, q = 0.7, volume, attack, hold, decay }: { type?: BiquadFilterType; frequency: number; q?: number; volume: number; attack: number; hold: number; decay: number },
): number {
  const { ctx, at, pitch } = voice;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.value = frequency * pitch;
  const { gain, end } = envelope(voice, volume, attack, decay, hold);
  filter.connect(gain);
  const source = ctx.createBufferSource();
  source.buffer = voice.noise;
  source.loop = true;
  source.connect(filter);
  source.start(at, Math.random() * voice.noise.duration);
  source.stop(end + 0.02);
  return end - at;
}

/** One held oscillator through a filter: the hum under a motor or a pair of clippers. */
function drone(
  voice: SynthVoice,
  { frequency, type = 'sawtooth', filter = 'lowpass', cutoff, q = 0.7, volume, attack, hold, decay }: { frequency: number; type?: OscillatorType; filter?: BiquadFilterType; cutoff: number; q?: number; volume: number; attack: number; hold: number; decay: number },
): number {
  const { ctx, at, pitch } = voice;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = frequency * pitch;
  const shape = ctx.createBiquadFilter();
  shape.type = filter;
  shape.Q.value = q;
  shape.frequency.value = cutoff * pitch;
  const { gain, end } = envelope(voice, volume, attack, decay, hold);
  osc.connect(shape).connect(gain);
  osc.start(at);
  osc.stop(end + 0.02);
  return end - at;
}

function layered(...loops: LoopSynth[]): LoopSynth {
  return {
    setPitch: (pitch, at) => {
      for (const loop of loops) loop.setPitch(pitch, at);
    },
    stop: (at) => {
      for (const loop of loops) loop.stop(at);
    },
  };
}

/** A gain swung by a sine between 0 and `depth` times its base, `rate` times a second. */
function wobble(ctx: BaseAudioContext, at: number, rate: number, depth: number): { gain: GainNode; lfo: OscillatorNode } {
  const gain = ctx.createGain();
  gain.gain.value = depth / 2;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = rate;
  const swing = ctx.createGain();
  swing.gain.value = depth / 2;
  lfo.connect(swing).connect(gain.gain);
  lfo.start(at);
  return { gain, lfo };
}

/** Crickets: high tones trilling fast inside slower chirps, each chirp's edges softened so the gate does not click. */
function crickets(voice: SynthVoice): LoopSynth {
  const { ctx, at, pitch } = voice;
  const singers = [
    { tone: 4300, trill: 31, chirp: 2.6, volume: 0.06, start: 0 },
    { tone: 4780, trill: 38, chirp: 1.7, volume: 0.04, start: 0.27 },
  ];
  const carriers: { osc: OscillatorNode; tone: number }[] = [];
  const sources: OscillatorNode[] = [];
  for (const singer of singers) {
    const osc = ctx.createOscillator();
    osc.frequency.value = singer.tone * pitch;
    const trill = wobble(ctx, at, singer.trill, 1);
    const gate = ctx.createGain();
    gate.gain.value = singer.volume / 2;
    const chirp = ctx.createOscillator();
    chirp.type = 'square';
    chirp.frequency.value = singer.chirp;
    const soften = ctx.createBiquadFilter();
    soften.frequency.value = 35;
    soften.Q.value = 0.5;
    const depth = ctx.createGain();
    depth.gain.value = singer.volume / 2;
    chirp.connect(soften).connect(depth).connect(gate.gain);
    osc.connect(trill.gain).connect(gate).connect(voice.out);
    osc.start(at);
    chirp.start(at + singer.start);
    carriers.push({ osc, tone: singer.tone });
    sources.push(osc, trill.lfo, chirp);
  }
  return {
    setPitch: (next, when) => {
      for (const { osc, tone } of carriers) osc.frequency.setTargetAtTime(tone * next, when, 0.1);
    },
    stop: (when) => {
      for (const source of sources) source.stop(when);
    },
  };
}

/** A wood oven: a low roar with a fluttering hiss on top, the flutter from two sines at odd rates beating. */
function oven(voice: SynthVoice): LoopSynth {
  const { ctx, at } = voice;
  const roar = noiseLoop(voice, { frequency: 240, q: 0.6, volume: 1.1 });
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2600;
  filter.Q.value = 1.5;
  const first = wobble(ctx, at, 6.1, 1);
  const second = wobble(ctx, at, 8.7, 1);
  const level = ctx.createGain();
  level.gain.value = 0.5;
  filter.connect(first.gain).connect(second.gain).connect(level).connect(voice.out);
  const source = ctx.createBufferSource();
  source.buffer = voice.noise;
  source.loop = true;
  source.connect(filter);
  source.start(at, Math.random() * voice.noise.duration);
  return {
    setPitch: (pitch, when) => roar.setPitch(pitch, when),
    stop: (when) => {
      roar.stop(when);
      source.stop(when);
      first.lfo.stop(when);
      second.lfo.stop(when);
    },
  };
}

function step(volume: number, play: (voice: SynthVoice) => number): SoundDefinition {
  return { bus: 'effects', volume, range: 30, vary: 0.08, gapMs: 90, maxVoices: 3, play };
}

function knock(voice: SynthVoice, volume: number): number {
  return Math.max(thump(voice, { from: 200, to: 100, length: 0.06, volume: 0.18 * volume }), noiseBurst(voice, { frequency: 1600, q: 1.2, length: 0.04, volume: 0.45 * volume }));
}

/** Iron plates knocking together. */
function clank(voice: SynthVoice, volume: number): number {
  return Math.max(
    ring(voice, { frequency: 380, ratios: [1, 2.71, 4.93], length: 0.45, volume: 0.12 * volume }),
    noiseBurst(voice, { frequency: 2400, q: 1.4, length: 0.04, volume: 0.6 * volume }),
    thump(voice, { from: 150, to: 70, length: 0.1, volume: 0.25 * volume }),
  );
}

function buzz(voice: SynthVoice, hold: number): number {
  return Math.max(
    drone(voice, { frequency: 118, filter: 'bandpass', cutoff: 1700, q: 1.6, volume: 0.16, attack: 0.03, hold, decay: 0.08 }),
    drone(voice, { frequency: 236, type: 'square', filter: 'bandpass', cutoff: 2600, q: 2, volume: 0.05, attack: 0.03, hold, decay: 0.08 }),
    bed(voice, { type: 'highpass', frequency: 4500, volume: 0.12, attack: 0.04, hold, decay: 0.1 }),
  );
}

/** On foot, in and round the city's buildings, the training stations and the city map: see the Sound section of CLAUDE.md. */
export const library: SoundLibrary = {
  sounds: {
    'city.step.pavement': step(0.31, (voice) => Math.max(noiseBurst(voice, { frequency: 1900, q: 1.3, length: 0.045, volume: 0.7 }), thump(voice, { from: 150, to: 80, length: 0.07, volume: 0.12 }))),
    'city.step.grass': step(0.28, (voice) =>
      Math.max(noiseBurst(voice, { frequency: 3000, to: 1700, q: 0.7, length: 0.08, attack: 0.012, volume: 0.55 }), thump(voice, { from: 110, to: 60, length: 0.06, volume: 0.06 })),
    ),
    'city.step.dirt': step(0.4, (voice) =>
      Math.max(
        noiseBurst(voice, { frequency: 1100, q: 0.9, length: 0.055, volume: 0.7 }),
        noiseBurst(later(voice, 0.015), { type: 'highpass', frequency: 3800, length: 0.035, volume: 0.22 }),
        thump(voice, { from: 120, to: 70, length: 0.06, volume: 0.08 }),
      ),
    ),
    'city.step.floor': step(0.39, (voice) =>
      Math.max(click(voice, { frequency: 800, length: 0.03, volume: 0.05 }), noiseBurst(voice, { frequency: 2600, q: 1.8, length: 0.03, volume: 0.55 }), thump(voice, { from: 170, to: 90, length: 0.06, volume: 0.12 })),
    ),
    'city.jump': {
      volume: 0.67,
      bus: 'effects',
      range: 25,
      vary: 0.05,
      gapMs: 150,
      play: (voice) => Math.max(noiseBurst(voice, { frequency: 1000, q: 0.8, length: 0.06, volume: 0.45 }), whoosh(voice, { from: 350, to: 1100, length: 0.2, volume: 0.35 })),
    },
    'city.land': {
      volume: 0.45,
      bus: 'effects',
      range: 30,
      vary: 0.05,
      gapMs: 150,
      play: (voice) => Math.max(thump(voice, { from: 120, to: 45, length: 0.2, volume: 0.32 }), noiseBurst(voice, { type: 'lowpass', frequency: 900, length: 0.1, volume: 0.8 })),
    },
    'city.dive': {
      volume: 0.6,
      bus: 'effects',
      range: 25,
      vary: 0.05,
      gapMs: 200,
      play: (voice) => whoosh(voice, { from: 300, to: 900, length: 0.28, volume: 0.6 }),
    },
    'city.slide': {
      volume: 0.28,
      bus: 'effects',
      range: 30,
      vary: 0.05,
      gapMs: 200,
      play: (voice) => Math.max(noiseBurst(voice, { type: 'lowpass', frequency: 1600, to: 500, length: 0.42, attack: 0.02, volume: 0.8 }), thump(voice, { from: 100, to: 50, length: 0.15, volume: 0.25 })),
    },
    'city.crouch': {
      volume: 0.43,
      bus: 'effects',
      range: 20,
      vary: 0.06,
      gapMs: 120,
      play: (voice) => noiseBurst(voice, { frequency: 1300, to: 800, q: 0.7, length: 0.12, attack: 0.025, volume: 0.45 }),
    },
    'city.breath': {
      bus: 'effects',
      vary: 0.06,
      gapMs: 400,
      maxVoices: 1,
      play: (voice) => noiseBurst(voice, { frequency: 700, to: 480, q: 1.4, length: 0.3, attack: 0.08, volume: 0.4 }),
    },
    'city.door': {
      volume: 0.63,
      bus: 'effects',
      range: 25,
      vary: 0.04,
      gapMs: 300,
      maxVoices: 2,
      play: (voice) => {
        click(voice, { frequency: 2400, length: 0.02, volume: 0.07, type: 'square' });
        noiseBurst(later(voice, 0.02), { type: 'lowpass', frequency: 700, length: 0.22, attack: 0.07, volume: 0.35 });
        const shut = later(voice, 0.42);
        return 0.42 + Math.max(thump(shut, { from: 120, to: 60, length: 0.14, volume: 0.22 }), noiseBurst(shut, { frequency: 900, length: 0.05, volume: 0.3 }));
      },
    },
    'city.bell': {
      bus: 'effects',
      range: 25,
      vary: 0.02,
      gapMs: 400,
      maxVoices: 2,
      play: (voice) => {
        const bell = (at: number, frequency: number, volume: number) => ring(later(voice, at), { frequency, ratios: [1, 2.32, 4.25], length: 0.9, volume });
        return Math.max(bell(0, 2093, 0.09), bell(0.11, 2349, 0.06), bell(0.23, 2093, 0.04));
      },
    },
    'city.register': {
      volume: 0.44,
      bus: 'effects',
      range: 20,
      gapMs: 300,
      maxVoices: 1,
      play: (voice) => {
        [0, 0.07, 0.15].forEach((at, index) => click(later(voice, at), { frequency: 2600 - index * 200, length: 0.018, volume: 0.07, type: 'square' }));
        noiseBurst(later(voice, 0.24), { frequency: 700, to: 350, q: 0.9, length: 0.16, attack: 0.04, volume: 0.6 });
        const shut = later(voice, 0.44);
        return 0.44 + Math.max(thump(shut, { from: 170, to: 70, length: 0.12, volume: 0.3 }), noiseBurst(shut, { frequency: 2200, q: 2, length: 0.05, volume: 0.3 }));
      },
    },
    'city.grab': {
      volume: 0.58,
      bus: 'effects',
      range: 20,
      vary: 0.06,
      gapMs: 150,
      play: (voice) => Math.max(whoosh(voice, { from: 500, to: 2000, length: 0.12, volume: 0.7 }), noiseBurst(later(voice, 0.06), { type: 'highpass', frequency: 4500, length: 0.04, volume: 0.2 })),
    },
    'city.restock': {
      volume: 0.54,
      bus: 'effects',
      range: 30,
      gapMs: 500,
      maxVoices: 1,
      play: (voice) => Math.max(...[0, 0.16, 0.29, 0.47, 0.6].map((at, index) => at + knock({ ...later(voice, at), pitch: voice.pitch * (1 + ((index * 7) % 5) * 0.06) }, 1 - index * 0.1))),
    },
    'city.crate': {
      volume: 0.38,
      bus: 'effects',
      range: 40,
      vary: 0.08,
      gapMs: 200,
      play: (voice) =>
        Math.max(
          thump(voice, { from: 95, to: 50, length: 0.22, volume: 0.4 }),
          noiseBurst(voice, { type: 'lowpass', frequency: 800, length: 0.12, volume: 0.7 }),
          noiseBurst(later(voice, 0.02), { frequency: 1800, q: 1.5, length: 0.04, volume: 0.3 }),
        ),
    },
    'city.garage.move': {
      volume: 0.55,
      bus: 'effects',
      range: 35,
      vary: 0.03,
      gapMs: 400,
      maxVoices: 2,
      play: (voice) => {
        for (let n = 0; n < 10; n++) noiseBurst(later(voice, 0.08 + n * 0.11), { frequency: 2200, q: 2.5, length: 0.02, volume: 0.2 });
        return Math.max(
          bed(voice, { frequency: 260, volume: 0.9, attack: 0.2, hold: 0.85, decay: 0.2 }),
          drone(voice, { frequency: 96, cutoff: 400, volume: 0.05, attack: 0.15, hold: 0.9, decay: 0.15 }),
        );
      },
    },
    'city.garage.stop': {
      volume: 0.46,
      bus: 'effects',
      range: 35,
      gapMs: 300,
      maxVoices: 2,
      play: (voice) => Math.max(thump(voice, { from: 110, to: 50, length: 0.22, volume: 0.38 }), noiseBurst(voice, { frequency: 1400, length: 0.06, volume: 0.35 })),
    },
    'city.pizza.doorbell': {
      bus: 'effects',
      range: 30,
      gapMs: 1000,
      maxVoices: 1,
      play: (voice) => chime(voice, { notes: [659.3, 523.3], gap: 0.42, length: 0.9, volume: 0.16, shimmer: 0.2 }),
    },
    'city.plot.sold': {
      volume: 0.5,
      bus: 'effects',
      range: 30,
      gapMs: 500,
      maxVoices: 1,
      play: (voice) => {
        const hammer = (at: number) =>
          at + Math.max(thump(later(voice, at), { from: 240, to: 130, length: 0.06, volume: 0.3 }), noiseBurst(later(voice, at), { frequency: 1300, q: 1.4, length: 0.035, volume: 0.6 }), click(later(voice, at), { frequency: 900, length: 0.03, volume: 0.08 }));
        return Math.max(hammer(0), hammer(0.26), 0.5 + noiseBurst(later(voice, 0.5), { frequency: 2500, to: 1200, q: 0.6, length: 0.12, attack: 0.02, volume: 0.4 }));
      },
    },
    'city.training.press': {
      bus: 'effects',
      range: 30,
      vary: 0.05,
      gapMs: 200,
      play: (voice) => Math.max(noiseBurst(voice, { frequency: 4200, q: 3, length: 0.06, volume: 0.35 }), ring(voice, { frequency: 1150, ratios: [1, 1.53], length: 0.25, volume: 0.025 })),
    },
    'city.training.clank': { bus: 'effects', volume: 0.41, range: 35, vary: 0.04, gapMs: 150, play: (voice) => clank(voice, 1) },
    'city.training.rack': { bus: 'effects', volume: 0.46, range: 35, vary: 0.03, gapMs: 300, maxVoices: 1, play: (voice) => Math.max(clank({ ...voice, pitch: voice.pitch * 0.9 }, 1.2), 0.12 + clank(later(voice, 0.12), 0.5)) },
    'city.cage.machine': {
      volume: 0.44,
      bus: 'effects',
      range: 35,
      gapMs: 300,
      maxVoices: 1,
      play: (voice) =>
        Math.max(
          thump(voice, { from: 210, to: 60, length: 0.12, volume: 0.42 }),
          noiseBurst(voice, { frequency: 1200, to: 3200, q: 1.2, length: 0.06, volume: 0.8 }),
          whoosh(later(voice, 0.03), { from: 900, to: 2500, length: 0.18, volume: 0.4 }),
        ),
    },
    'city.cage.swing': {
      volume: 0.58,
      bus: 'effects',
      range: 20,
      vary: 0.05,
      gapMs: 200,
      maxVoices: 1,
      play: (voice) => whoosh(voice, { from: 280, to: 1000, length: 0.22, volume: 0.8 }),
    },
    'city.cage.crack': {
      volume: 0.38,
      bus: 'effects',
      range: 50,
      vary: 0.03,
      gapMs: 200,
      maxVoices: 1,
      play: (voice) =>
        Math.max(
          noiseBurst(voice, { type: 'highpass', frequency: 2200, length: 0.035, volume: 0.9 }),
          click(voice, { frequency: 1700, length: 0.02, volume: 0.12, type: 'square' }),
          thump(voice, { from: 500, to: 180, length: 0.06, volume: 0.38 }),
          ring(voice, { frequency: 1250, ratios: [1, 1.9], length: 0.15, volume: 0.05 }),
        ),
    },
    'city.cage.net': {
      volume: 0.6,
      bus: 'effects',
      range: 30,
      vary: 0.06,
      gapMs: 200,
      maxVoices: 1,
      play: (voice) => Math.max(noiseBurst(voice, { type: 'lowpass', frequency: 900, length: 0.16, attack: 0.01, volume: 0.7 }), thump(voice, { from: 90, to: 55, length: 0.1, volume: 0.18 })),
    },
    'city.elevator': {
      bus: 'ui',
      gapMs: 600,
      maxVoices: 1,
      play: (voice) => chime(voice, { notes: [1318.5], length: 0.9, volume: 0.13, shimmer: 0.35 }),
    },
    'city.barber.trim': {
      bus: 'ui',
      vary: 0.03,
      gapMs: 350,
      maxVoices: 1,
      play: (voice) => buzz(voice, 0.3),
    },
    'city.barber.clippers': {
      bus: 'ui',
      gapMs: 600,
      maxVoices: 1,
      play: (voice) => Math.max(buzz(voice, 0.5), buzz({ ...later(voice, 0.7), pitch: voice.pitch * 0.97 }, 0.35) + 0.7),
    },
    'city.map.pin': {
      bus: 'ui',
      gapMs: 120,
      maxVoices: 2,
      play: (voice) => Math.max(thump(voice, { from: 320, to: 200, length: 0.06, volume: 0.12 }), 0.04 + chime(later(voice, 0.04), { notes: [1760], length: 0.35, volume: 0.13, shimmer: 0.25 })),
    },
    'city.map.unpin': {
      bus: 'ui',
      gapMs: 120,
      maxVoices: 1,
      play: (voice) => sweep(voice, { from: 1100, to: 700, length: 0.1, volume: 0.14, type: 'triangle', lowpass: 2500 }),
    },
    'city.map.arrive': {
      bus: 'ui',
      gapMs: 1000,
      maxVoices: 1,
      play: (voice) => chime(voice, { notes: [784, 1175], gap: 0.09, length: 0.55, volume: 0.14, shimmer: 0.3 }),
    },
    'city.ambience.bird': {
      volume: 1.6,
      bus: 'ambience',
      range: 50,
      vary: 0.08,
      gapMs: 300,
      maxVoices: 2,
      play: (voice) => {
        const notes = 2 + Math.floor(Math.random() * 4);
        const base = 2600 + Math.random() * 1600;
        let at = 0;
        let end = 0;
        for (let n = 0; n < notes; n++) {
          const length = 0.04 + Math.random() * 0.06;
          const up = Math.random() < 0.6;
          end = Math.max(end, at + sweep(later(voice, at), { from: base * (up ? 0.85 : 1.15), to: base * (up ? 1.2 : 0.8), length, volume: 0.05, attack: 0.006 }));
          at += length + 0.03 + Math.random() * 0.07;
        }
        return end;
      },
    },
    'city.ambience.owl': {
      volume: 2,
      bus: 'ambience',
      range: 90,
      vary: 0.04,
      gapMs: 5000,
      maxVoices: 1,
      play: (voice) =>
        Math.max(sweep(voice, { from: 410, to: 370, length: 0.3, attack: 0.06, volume: 0.07, lowpass: 900 }), 0.45 + sweep(later(voice, 0.45), { from: 400, to: 355, length: 0.45, attack: 0.08, volume: 0.07, lowpass: 900 })),
    },
  },
  loops: {
    'city.ambience.traffic': {
      volume: 0.4,
      bus: 'ambience',
      build: (voice) => layered(noiseLoop(voice, { frequency: 170, q: 0.4, volume: 1 }), noiseLoop(voice, { frequency: 650, q: 0.3, volume: 0.12 })),
    },
    'city.ambience.wind': {
      volume: 0.22,
      bus: 'ambience',
      build: (voice) => noiseLoop(voice, { type: 'bandpass', frequency: 420, q: 0.5, volume: 0.7 }),
    },
    'city.ambience.crickets': { bus: 'ambience', volume: 0.8, build: crickets },
    'city.ambience.room': {
      volume: 0.28,
      bus: 'ambience',
      build: (voice) => layered(noiseLoop(voice, { frequency: 130, q: 0.5, volume: 0.8 }), toneLoop(voice, { frequency: 120, type: 'sine', volume: 0.012, lowpass: 400, detune: 2 })),
    },
    'city.ambience.fountain': {
      volume: 0.2,
      bus: 'ambience',
      range: 32,
      build: (voice) =>
        layered(
          noiseLoop(voice, { type: 'bandpass', frequency: 1400, q: 0.5, volume: 1.1 }),
          noiseLoop(voice, { type: 'highpass', frequency: 3500, volume: 0.1 }),
          noiseLoop(voice, { frequency: 300, volume: 0.35 }),
        ),
    },
    'city.ambience.stadium': {
      volume: 0.31,
      bus: 'ambience',
      range: 140,
      build: (voice) => layered(noiseLoop(voice, { frequency: 300, q: 0.5, volume: 0.6 }), toneLoop(voice, { frequency: 120, type: 'triangle', volume: 0.04, lowpass: 500, detune: 3 })),
    },
    'city.pizza.oven': { bus: 'ambience', volume: 0.45, range: 16, build: oven },
    'city.training.belt': {
      volume: 0.55,
      bus: 'effects',
      range: 25,
      build: (voice) => layered(toneLoop(voice, { frequency: 85, type: 'triangle', volume: 0.12, lowpass: 700 }), noiseLoop(voice, { frequency: 1200, q: 0.6, volume: 0.3 })),
    },
  },
};
