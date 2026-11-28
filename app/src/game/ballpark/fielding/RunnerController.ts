import type { PlayState } from './PlayState.js';
import type { RunnerIntent } from './RunnerIntent.js';
import type { RunnerState } from './RunnerState.js';

/** Drives one runner: a bot now, the player later. */
export interface RunnerController {
  think(play: PlayState, self: RunnerState): RunnerIntent;
}
