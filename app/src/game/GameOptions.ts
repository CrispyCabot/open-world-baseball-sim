import type { Controls, GameMode, Snapshot } from '@owbs/shared';

export interface GameOptions {
  controls: Controls;
  /** A saved game to put back, or null for a fresh one. */
  snapshot: Snapshot | null;
  /** The mode of a fresh game; a saved game keeps its own. */
  mode: GameMode;
}
