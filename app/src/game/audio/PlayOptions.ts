import type { SoundPosition } from './SoundPosition.js';

export interface PlayOptions {
  /** Multiplies the sound's own volume, 1 by default. */
  volume?: number;
  /** Multiplies every frequency, 1 by default. */
  pitch?: number;
  /** Where the sound comes from; left out, it plays at the listener, centered. */
  at?: SoundPosition;
  /** Seconds to wait before it starts. */
  delay?: number;
}
