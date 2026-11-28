import * as THREE from 'three';
import type { FielderController } from './FielderController.js';
import type { FielderIntent } from './FielderIntent.js';
import type { FielderState } from './FielderState.js';
import { FIRST_BASEMAN } from './diamond.js';
import type { PlayState } from './PlayState.js';

const STRETCH = 1.2;
const REACHABLE = 2.4;

/** Covers first: stands on the bag and, while a throw is coming, shifts along it to meet the ball, never further than a stretch. */
export class FirstBaseBot implements FielderController {
  private readonly goal = new THREE.Vector3();
  private readonly shift = new THREE.Vector3();
  private readonly intent: FielderIntent = { move: new THREE.Vector2(), sprint: true, dive: false, throw: null };

  think(play: PlayState, self: FielderState): FielderIntent {
    const { ball } = play;
    this.goal.copy(FIRST_BASEMAN);
    if (ball.kind === 'thrown' && !ball.holder) {
      const from = Math.max(0, Math.floor((play.clock - ball.startAt) / ball.step));
      let best = Infinity;
      for (let n = from; n < ball.path.length; n++) {
        const point = ball.path[n];
        if (!point || point.y > REACHABLE) continue;
        const distance = Math.hypot(point.x - FIRST_BASEMAN.x, point.z - FIRST_BASEMAN.z);
        if (distance < best) {
          best = distance;
          this.goal.set(point.x, 0, point.z);
        }
      }
      const shift = this.shift.subVectors(this.goal, FIRST_BASEMAN);
      if (shift.length() > STRETCH) shift.setLength(STRETCH);
      this.goal.addVectors(FIRST_BASEMAN, shift);
    }
    const dx = this.goal.x - self.position.x;
    const dz = this.goal.z - self.position.z;
    const distance = Math.hypot(dx, dz);
    const pace = distance < 0.03 ? 0 : Math.min(1, distance / 0.4);
    this.intent.move.set(distance > 0 ? (dx / distance) * pace : 0, distance > 0 ? (dz / distance) * pace : 0);
    return this.intent;
  }
}
