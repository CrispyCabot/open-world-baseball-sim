import type { SoundLibrary } from '../SoundLibrary.js';
import { chime, sweep } from '../synth.js';

/** Street races: the start lights, each checkpoint and the finish, on the ui bus so they read over the engines. */
export const library: SoundLibrary = {
  sounds: {
    'race.countdown': {
      bus: 'ui',
      gapMs: 400,
      maxVoices: 1,
      play: (voice) => sweep(voice, { from: 523, length: 0.22, volume: 0.12, type: 'square', attack: 0.005, lowpass: 2200 }),
    },
    'race.go': {
      bus: 'ui',
      gapMs: 400,
      maxVoices: 1,
      play: (voice) => sweep(voice, { from: 1046.5, length: 0.55, volume: 0.14, type: 'square', attack: 0.005, lowpass: 2600 }),
    },
    'race.checkpoint': {
      bus: 'ui',
      gapMs: 300,
      maxVoices: 1,
      play: (voice) => chime(voice, { notes: [988, 1318.5], gap: 0.06, length: 0.35, volume: 0.15, shimmer: 0.3 }),
    },
    'race.finish': {
      bus: 'ui',
      gapMs: 1000,
      maxVoices: 1,
      play: (voice) => chime(voice, { notes: [784, 988, 1175, 1568], gap: 0.1, length: 0.7, volume: 0.16, shimmer: 0.35 }),
    },
  },
};
