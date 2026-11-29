import * as THREE from 'three';
import { INFIELD_SCALE } from '../field.js';
import { chooseThrow } from './botThrows.js';
import type { FielderController } from './FielderController.js';
import type { FielderIntent } from './FielderIntent.js';
import type { FielderState } from './FielderState.js';
import type { FieldPosition } from './FieldPosition.js';
import type { PlayState } from './PlayState.js';
import { coverFor, coverSpot, spotFor } from './positions.js';

const STRETCH = 1.2;
const REACHABLE = 2.4;
/** Metres out on a regulation infield where the batted ball's side is read; it scales with the infield in use. */
const SIDE_REACH = 15;

/** Which side of the field the batted ball is going: + toward third, - toward first, read where it first passes SIDE_REACH out. */
function ballSide(play: PlayState): number {
  const { path } = play.ball;
  const out = path.find((point) => Math.hypot(point.x, point.z) > SIDE_REACH * INFIELD_SCALE) ?? path[path.length - 1];
  return out?.x ?? 0;
}

/**
 * An infielder or catcher who covers a base: set up at the position, break for the bag at contact by the rule in
 * coverFor, stretch along the bag to meet a throw, and throw on when another out can still be made. A fielder
 * with no base to cover holds the spot and stays out of the play.
 */
export class CoverBot implements FielderController {
  private base: number | null = null;
  private decided = false;
  private readonly goal = new THREE.Vector3();
  private readonly cover = new THREE.Vector3();
  private readonly shift = new THREE.Vector3();
  private readonly intent: FielderIntent = { move: new THREE.Vector2(), sprint: true, dive: false, jump: false, throw: null, look: null, fieldBatted: false, takeThrows: false };

  constructor(private readonly position: FieldPosition) {}

  /** Whether this bot is in the play: covering a bag, and so catching throws. */
  get covering(): boolean {
    return this.base !== null;
  }

  think(play: PlayState, self: FielderState): FielderIntent {
    const { intent } = this;
    if (play.contactAt !== null && !this.decided) {
      this.decided = true;
      this.base = coverFor(this.position, ballSide(play));
      if (this.base !== null) this.cover.copy(coverSpot(this.base));
    }
    const covering = this.base !== null;
    if (covering) this.goal.copy(this.cover);
    else spotFor(this.position, this.goal);
    const { ball } = play;
    if (covering && ball.kind === 'thrown' && !ball.holder && ball.thrower !== self.id) this.meetThrow(play);
    intent.takeThrows = covering;
    intent.look = ball.position;
    intent.throw = ball.holder === self.id && self.throwAt === null ? chooseThrow(play, self) : null;
    const dx = this.goal.x - self.position.x;
    const dz = this.goal.z - self.position.z;
    const distance = Math.hypot(dx, dz);
    const pace = distance < 0.03 ? 0 : Math.min(1, distance / 0.4);
    intent.move.set(distance > 0 ? (dx / distance) * pace : 0, distance > 0 ? (dz / distance) * pace : 0);
    return intent;
  }

  /** Shifts along the bag toward where the throw comes in low enough to catch, never further than a stretch. */
  private meetThrow(play: PlayState) {
    const { ball } = play;
    const from = Math.max(0, Math.floor((play.clock - ball.startAt) / ball.step));
    let best = Infinity;
    for (let n = from; n < ball.path.length; n++) {
      const point = ball.path[n];
      if (!point || point.y > REACHABLE) continue;
      const distance = Math.hypot(point.x - this.cover.x, point.z - this.cover.z);
      if (distance < best) {
        best = distance;
        this.goal.set(point.x, 0, point.z);
      }
    }
    const shift = this.shift.subVectors(this.goal, this.cover);
    if (shift.length() > STRETCH) shift.setLength(STRETCH);
    this.goal.addVectors(this.cover, shift);
  }
}
