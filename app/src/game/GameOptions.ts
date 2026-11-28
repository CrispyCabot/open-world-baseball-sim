import type { Controls, Snapshot } from '@owbs/shared';

export interface GameOptions {
  controls: Controls;
  /** A saved game to put back, or null for a fresh one. */
  snapshot: Snapshot | null;
}
