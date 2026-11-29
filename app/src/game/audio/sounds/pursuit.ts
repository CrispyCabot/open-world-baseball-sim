import type { LoopSynth } from '../LoopSynth.js';
import type { SoundLibrary } from '../SoundLibrary.js';
import type { SynthVoice } from '../SynthVoice.js';
import { click, noiseBurst, sweep, thump } from '../synth.js';

function later(voice: SynthVoice, seconds: number): SynthVoice {
  return { ...voice, at: voice.at + seconds };
}

function gain(voice: SynthVoice, value: number, into: AudioNode | AudioParam): GainNode {
  const node = voice.ctx.createGain();
  node.gain.value = value;
  if ('value' in into) node.connect(into);
  else node.connect(into);
  return node;
}

function filter(voice: SynthVoice, type: BiquadFilterType, frequency: number, q: number, into: AudioNode): BiquadFilterNode {
  const node = voice.ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = Math.max(20, frequency);
  node.Q.value = q;
  node.connect(into);
  return node;
}

function oscillator(voice: SynthVoice, type: OscillatorType, frequency: number, into: AudioNode | AudioParam): OscillatorNode {
  const osc = voice.ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = Math.max(0.01, frequency);
  if ('value' in into) osc.connect(into);
  else osc.connect(into);
  osc.start(voice.at);
  return osc;
}

function noise(voice: SynthVoice, into: AudioNode): AudioBufferSourceNode {
  const source = voice.ctx.createBufferSource();
  source.buffer = voice.noise;
  source.loop = true;
  source.connect(into);
  source.start(voice.at, Math.random() * voice.noise.duration);
  return source;
}

/** A store's burglar bell: two struck partials chattered on and off by a fast clapper. */
function alarmLoop(voice: SynthVoice): LoopSynth {
  const out = gain(voice, 0.5, voice.out);
  const clapper = gain(voice, 0.5, out);
  const tones = [1180, 2830].map((frequency, n) => oscillator(voice, n ? 'sine' : 'triangle', frequency * voice.pitch, gain(voice, n ? 0.35 : 1, clapper)));
  const chatter = oscillator(voice, 'square', 17, gain(voice, 0.5, clapper.gain));
  return {
    setPitch: (pitch, when) => tones.forEach((tone, n) => tone.frequency.setTargetAtTime((n ? 2830 : 1180) * pitch, when, 0.05)),
    stop: (when) => {
      for (const tone of tones) tone.stop(when);
      chatter.stop(when);
    },
  };
}

/** Rotor blades: low-passed noise thudding about eleven times a second, over a faint turbine whine. */
function helicopterLoop(voice: SynthVoice): LoopSynth {
  const level = gain(voice, 0.9, voice.out);
  const thud = gain(voice, 0.45, level);
  const body = filter(voice, 'lowpass', 260 * voice.pitch, 0.9, thud);
  const air = noise(voice, body);
  const blades = oscillator(voice, 'sawtooth', 11 * voice.pitch, gain(voice, 0.45, thud.gain));
  const whine = oscillator(voice, 'sine', 430 * voice.pitch, gain(voice, 0.04, level));
  return {
    setPitch: (pitch, when) => {
      blades.frequency.setTargetAtTime(11 * pitch, when, 0.2);
      whine.frequency.setTargetAtTime(430 * pitch, when, 0.2);
    },
    stop: (when) => {
      air.stop(when);
      blades.stop(when);
      whine.stop(when);
    },
  };
}

/** Roadblock spikes, the police radio, the jewelry store's alarm bell and the helicopter. */
export const library: SoundLibrary = {
  sounds: {
    'pursuit.spikes': {
      volume: 0.6,
      bus: 'effects',
      range: 90,
      gapMs: 400,
      maxVoices: 1,
      play: (voice) => {
        let last = 0;
        for (let n = 0; n < 5; n++) last = Math.max(last, n * 0.045 + noiseBurst(later(voice, n * 0.045), { type: 'highpass', frequency: 2200, length: 0.03, volume: 0.5 }));
        return Math.max(
          last,
          thump(voice, { from: 120, to: 50, length: 0.25, volume: 0.45 }),
          0.05 + noiseBurst(later(voice, 0.05), { type: 'bandpass', frequency: 4200, to: 1800, q: 0.8, attack: 0.02, length: 0.9, volume: 0.55 }),
        );
      },
    },
    'pursuit.radio': {
      volume: 0.5,
      bus: 'effects',
      gapMs: 1500,
      maxVoices: 1,
      play: (voice) =>
        Math.max(
          noiseBurst(voice, { frequency: 1900, q: 1.4, length: 0.12, volume: 0.35 }),
          0.14 + sweep(later(voice, 0.14), { from: 1250, to: 1500, length: 0.08, volume: 0.08, type: 'square', lowpass: 2600 }),
          0.26 + sweep(later(voice, 0.26), { from: 1500, length: 0.08, volume: 0.08, type: 'square', lowpass: 2600 }),
          0.4 + noiseBurst(later(voice, 0.4), { frequency: 2100, q: 1.4, length: 0.18, volume: 0.3 }),
          0.6 + click(later(voice, 0.6), { frequency: 900, length: 0.03, volume: 0.1 }),
        ),
    },
  },
  loops: {
    'pursuit.alarm': { bus: 'effects', range: 110, build: alarmLoop, volume: 0.22 },
    'pursuit.helicopter': { bus: 'effects', range: 220, build: helicopterLoop, volume: 0.7 },
  },
};
