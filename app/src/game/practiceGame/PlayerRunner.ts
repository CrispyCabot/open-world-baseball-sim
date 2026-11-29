import * as THREE from 'three';
import type { PlayState } from '../ballpark/fielding/PlayState.js';
import type { RunnerController } from '../ballpark/fielding/RunnerController.js';
import type { RunnerIntent } from '../ballpark/fielding/RunnerIntent.js';
import type { RunnerState } from '../ballpark/fielding/RunnerState.js';

/**
 * The player on the bases: a free runner who goes wherever their own walking and sprinting take them. Whoever owns
 * it sets `at` to the player's feet in field space every frame; the play reads the bases touched from there.
 */
export class PlayerRunner implements RunnerController {
  readonly at = new THREE.Vector3();

  think(_play: PlayState, self: RunnerState): RunnerIntent {
    return { goal: self.along, at: this.at };
  }
}
