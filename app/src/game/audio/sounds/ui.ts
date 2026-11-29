import type { SoundLibrary } from '../SoundLibrary.js';
import { chime, click, noiseBurst, sweep, thump, whoosh } from '../synth.js';

/** Menus, buttons and money: short and soft, on the ui bus so they still play while the game is paused. */
export const library: SoundLibrary = {
  sounds: {
    'ui.press': {
      bus: 'ui',
      vary: 0.03,
      gapMs: 50,
      play: (voice) => Math.max(click(voice, { frequency: 1400, length: 0.035, volume: 0.22 }), thump(voice, { from: 420, to: 300, length: 0.05, volume: 0.12 })),
    },
    'ui.tab': {
      bus: 'ui',
      vary: 0.02,
      gapMs: 60,
      play: (voice) => Math.max(click(voice, { frequency: 1000, length: 0.05, volume: 0.2 }), noiseBurst(voice, { type: 'highpass', frequency: 3500, length: 0.02, volume: 0.06 })),
    },
    'ui.open': {
      bus: 'ui',
      gapMs: 150,
      maxVoices: 1,
      play: (voice) => Math.max(whoosh(voice, { from: 300, to: 1400, length: 0.22, volume: 0.9 }), sweep(voice, { from: 392, to: 523, length: 0.16, volume: 0.12, attack: 0.02 })),
    },
    'ui.close': {
      bus: 'ui',
      gapMs: 150,
      maxVoices: 1,
      play: (voice) => Math.max(whoosh(voice, { from: 1300, to: 280, length: 0.2, volume: 0.8 }), sweep(voice, { from: 523, to: 392, length: 0.14, volume: 0.1, attack: 0.015 })),
    },
    'ui.purchase': {
      bus: 'ui',
      gapMs: 120,
      maxVoices: 2,
      play: (voice) =>
        Math.max(
          chime(voice, { notes: [880, 1318.5], gap: 0.06, length: 0.28, volume: 0.16, shimmer: 0.25 }),
          noiseBurst(voice, { frequency: 5000, q: 2, length: 0.03, volume: 0.25 }),
        ),
    },
    'ui.earn': {
      bus: 'ui',
      gapMs: 300,
      maxVoices: 2,
      play: (voice) => chime(voice, { notes: [1046.5, 1318.5, 1568], gap: 0.055, length: 0.45, volume: 0.15, shimmer: 0.3 }),
    },
    'ui.denied': {
      bus: 'ui',
      gapMs: 250,
      maxVoices: 1,
      play: (voice) => {
        sweep(voice, { from: 330, to: 310, length: 0.1, volume: 0.2, type: 'triangle', attack: 0.008, lowpass: 1400 });
        return 0.11 + sweep({ ...voice, at: voice.at + 0.11 }, { from: 262, to: 247, length: 0.16, volume: 0.2, type: 'triangle', attack: 0.008, lowpass: 1400 });
      },
    },
  },
};
