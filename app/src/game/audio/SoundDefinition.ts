import type { SoundBus } from './SoundBus.js';
import type { SynthVoice } from './SynthVoice.js';

/** A named one-shot sound. */
export interface SoundDefinition {
  bus: SoundBus;
  /** Builds and schedules the sound; returns how many seconds it lasts. */
  play(voice: SynthVoice): number;
  /** Loudness before the player's volumes, 1 by default. */
  volume?: number;
  /** Metres at which a placed sound fades to nothing, 60 by default. */
  range?: number;
  /** Shortest time between two plays of this sound; plays inside it are dropped. 40 ms by default. */
  gapMs?: number;
  /** How many of this sound may sound at once, 3 by default. */
  maxVoices?: number;
  /** Random pitch spread per play, such as 0.05 for up to 5 percent either way. */
  vary?: number;
}
