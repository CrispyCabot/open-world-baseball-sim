import * as THREE from 'three';
import { SPRINT_SPEED } from '../Player.js';
import { BASE_PATH } from '../ballpark/field.js';
import { chooseThrow } from '../ballpark/fielding/botThrows.js';
import { BAG_REACH, bagPoint } from '../ballpark/fielding/diamond.js';
import type { FielderController } from '../ballpark/fielding/FielderController.js';
import type { FielderIntent } from '../ballpark/fielding/FielderIntent.js';
import type { FielderState } from '../ballpark/fielding/FielderState.js';
import type { PlayState } from '../ballpark/fielding/PlayState.js';
import { runSpeedFactor } from '../stats/effects.js';
import { type Defence, chasePace, chaseReact } from './Defence.js';
import type { GamePosition } from './GamePosition.js';

const ARRIVED = 0.03;
const EASE = 0.4;
const SPRINT_FROM = 2;
const SPARE = 0.15;

/**
 * A fielder in a practice game. It plays the batted ball, covers a base or backs up as the team's Defence says,
 * catches whatever comes within reach, and with the ball throws to the base where an out can still be made, or
 * runs the ball to the bag itself when it gets there before the runner. Deterministic: it reads only the play.
 */
export class GameFielderBot implements FielderController {
  private readonly goal = new THREE.Vector3();
  private readonly bag = new THREE.Vector3();
  private readonly intent: FielderIntent = { move: new THREE.Vector2(), sprint: false, dive: false, jump: false, throw: null, look: null, fieldBatted: true, takeThrows: true };

  constructor(
    private readonly position: GamePosition,
    private readonly defence: Defence,
  ) {}

  think(play: PlayState, self: FielderState): FielderIntent {
    const { intent } = this;
    this.defence.update(play);
    intent.throw = null;
    intent.look = play.ball.holder === self.id ? null : play.ball.position;
    let urgent: boolean;
    if (play.ball.holder === self.id) {
      intent.throw = self.throwAt === null ? chooseThrow(play, self) : null;
      urgent = !intent.throw && this.runToBag(play, self);
      if (!urgent) this.goal.copy(self.position);
    } else urgent = this.defence.goal(play, self, this.position, this.goal);
    const chasing = !play.ball.holder && this.defence.chasing(self.id);
    const reading = chasing && play.ball.kind === 'batted' && play.clock - (play.contactAt ?? 0) < chaseReact(this.position);
    const dx = this.goal.x - self.position.x;
    const dz = this.goal.z - self.position.z;
    const distance = Math.hypot(dx, dz);
    const top = chasing ? chasePace(this.position, self) : 1;
    const pace = distance < ARRIVED || reading ? 0 : Math.min(top, distance / EASE);
    intent.move.set(distance > 0 ? (dx / distance) * pace : 0, distance > 0 ? (dz / distance) * pace : 0);
    intent.sprint = chasing || (urgent && distance > SPRINT_FROM);
    return intent;
  }

  /** Carries the ball to the bag a forced runner needs when that beats them there; true when it is going. */
  private runToBag(play: PlayState, self: FielderState): boolean {
    let best = -1;
    for (const runner of play.runners) {
      if (runner.out || runner.scored || !runner.forced || play.clock < runner.startAt) continue;
      const next = runner.touched + 1;
      if (next > 4) continue;
      bagPoint(next, this.bag);
      const mine = Math.max(0, self.position.distanceTo(this.bag) - BAG_REACH) / (SPRINT_SPEED * runSpeedFactor(self.stats.speed));
      const theirs = (next * BASE_PATH - runner.along) / runner.speed;
      if (mine + SPARE < theirs && next > best) best = next;
    }
    if (best < 0) return false;
    bagPoint(best, this.goal);
    return true;
  }
}
