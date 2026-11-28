import type { FielderIntent } from './FielderIntent.js';
import type { FielderState } from './FielderState.js';
import type { PlayState } from './PlayState.js';

/** Drives one fielder: the player's input or a bot reading the play. */
export interface FielderController {
  think(play: PlayState, self: FielderState, dt: number): FielderIntent;
}
