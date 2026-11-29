import type { GameMode, Snapshot } from '@owbs/shared';

/** One run of the game; a new key builds a fresh world, from the snapshot when there is one. */
export interface Session {
  key: number;
  profileId: string | null;
  snapshot: Snapshot | null;
  /** The mode picked for a fresh game; a snapshot carries its own. */
  mode: GameMode;
}
