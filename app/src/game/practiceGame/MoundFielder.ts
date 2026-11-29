import * as THREE from 'three';
import type { FielderController } from '../ballpark/fielding/FielderController.js';
import type { FielderIntent } from '../ballpark/fielding/FielderIntent.js';
import type { FielderState } from '../ballpark/fielding/FielderState.js';
import type { PlayState } from '../ballpark/fielding/PlayState.js';

/** The player pitching: still on the rubber until the ball is hit, then their own fielder like anyone else's. */
export class MoundFielder implements FielderController {
  private readonly still: FielderIntent = { move: new THREE.Vector2(), sprint: false, dive: false, jump: false, throw: null, look: null, fieldBatted: false, takeThrows: false };

  constructor(private readonly fielder: FielderController) {}

  think(play: PlayState, self: FielderState, dt: number): FielderIntent {
    return play.contactAt === null ? this.still : this.fielder.think(play, self, dt);
  }
}
