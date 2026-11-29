import type { LoopSynth } from './LoopSynth.js';
import type { SoundBus } from './SoundBus.js';
import type { SynthVoice } from './SynthVoice.js';

/** A named looping sound, such as an engine, a siren or a crowd bed. */
export interface LoopDefinition {
  bus: SoundBus;
  /** Builds the loop's nodes into `voice.out`; the engine fades `out` in and out around it. */
  build(voice: SynthVoice): LoopSynth;
  volume?: number;
  range?: number;
}
