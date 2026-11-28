import type * as THREE from 'three';
import type { BattedBall } from '../BattedBall.js';
import type { BatterController } from './BatterController.js';
import type { FieldingDrill } from './FieldingDrill.js';
import type { PlayState } from './PlayState.js';

/** Hits the drill's planned ball for the attempt, so the batted ball lands or rolls where the drill wants it. */
export class PracticeBatterBot implements BatterController {
  constructor(
    private readonly drill: FieldingDrill,
    private readonly attempt: number,
  ) {}

  swing(_play: PlayState, ball: THREE.Vector3): BattedBall {
    return this.drill.hit(this.attempt, ball);
  }
}
