import type { SoundPosition } from './SoundPosition.js';

export interface LoopOptions {
  volume?: number;
  pitch?: number;
  /** Where the loop comes from; null plays it at the listener, centered. */
  at?: SoundPosition | null;
}
