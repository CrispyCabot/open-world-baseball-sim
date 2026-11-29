import * as THREE from 'three';
import { SPRINT_SPEED } from '../Player.js';
import { ACCURATE_POWER, chooseThrow, throwTo } from '../ballpark/fielding/botThrows.js';
import { BAG_REACH, bagPoint, toBag } from '../ballpark/fielding/diamond.js';
import type { FielderController } from '../ballpark/fielding/FielderController.js';
import type { FielderIntent } from '../ballpark/fielding/FielderIntent.js';
import type { FielderState } from '../ballpark/fielding/FielderState.js';
import type { PlayState } from '../ballpark/fielding/PlayState.js';
import type { ThrowIntent } from '../ballpark/fielding/ThrowIntent.js';
import { throwToward } from '../ballpark/fielding/throws.js';
import { runSpeedFactor } from '../stats/effects.js';
import { RELAY_REACH, holdBase, offBag, outfield } from './bases.js';
import { type Defence, chasePace, chaseReact } from './Defence.js';
import type { GamePosition } from './GamePosition.js';

const ARRIVED = 0.03;
const EASE = 0.4;
const SPRINT_FROM = 2;
const SPARE = 0.15;
const BESIDE = 10;
const BESIDE_TIME = 0.6;
const OUTFIELDERS: readonly GamePosition[] = ['leftField', 'centerField', 'rightField'];
const HOME_PLATE = new THREE.Vector3();

/**
 * A fielder in a practice game. It plays the batted ball, covers a base or backs up as the team's Defence says,
 * catches whatever comes within reach, and with the ball throws to the base where an out can still be made, runs
 * the ball to the bag itself when it gets there first, or throws it in from the outfield. Deterministic.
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
    intent.takeThrows = !this.besideThrower(play, self);
    if (play.homeRun) return this.standDown(self);
    let urgent: boolean;
    if (play.ball.holder === self.id) {
      intent.throw = self.throwAt === null ? (chooseThrow(play, self) ?? this.throwIn(play, self)) : null;
      urgent = !intent.throw && (this.runToBag(play, self) || this.chaseRunner(play, self));
      if (!urgent) this.goal.copy(self.position);
    } else urgent = this.defence.goal(play, self, this.position, this.goal);
    const chasing = !play.ball.holder && this.defence.chasing(self.id);
    const reading = chasing && play.ball.kind === 'batted' && play.clock - (play.contactAt ?? 0) < chaseReact(this.position, self);
    const dx = this.goal.x - self.position.x;
    const dz = this.goal.z - self.position.z;
    const distance = Math.hypot(dx, dz);
    const top = chasing ? chasePace(this.position, self) : 1;
    const pace = distance < ARRIVED || reading ? 0 : Math.min(top, distance / EASE);
    intent.move.set(distance > 0 ? (dx / distance) * pace : 0, distance > 0 ? (dz / distance) * pace : 0);
    intent.sprint = chasing || (urgent && distance > SPRINT_FROM);
    return intent;
  }

  /** On a home run the play is over for the defence: everyone stops where they are and watches the runners come round. */
  private standDown(self: FielderState): FielderIntent {
    const { intent } = this;
    intent.move.set(0, 0);
    intent.sprint = false;
    intent.look = self.position.lengthSq() > 1 ? HOME_PLATE : null;
    intent.fieldBatted = false;
    intent.takeThrows = false;
    return intent;
  }

  /** An outfielder lets a throw just made by a fielder beside them go by, as it is meant for someone further in. */
  private besideThrower(play: PlayState, self: FielderState): boolean {
    const { ball } = play;
    if (ball.kind !== 'thrown' || !OUTFIELDERS.includes(this.position) || play.clock - ball.startAt > BESIDE_TIME) return false;
    const thrower = play.fielders.find((fielder) => fielder.id === ball.thrower && fielder.id !== self.id);
    return !!thrower && thrower.position.distanceTo(self.position) < BESIDE;
  }

  /** From the outfield with no out to make, the ball goes in to the base ahead of the lead runner, through the cutoff man when it is too far for one throw. */
  private throwIn(play: PlayState, self: FielderState): ThrowIntent | null {
    if (!outfield(self.position)) return null;
    const base = holdBase(play);
    if (base === null) return null;
    bagPoint(base, this.bag);
    const reach = Math.hypot(this.bag.x - self.position.x, this.bag.z - self.position.z);
    const relay = reach > RELAY_REACH ? play.fielders.find((fielder) => fielder.id === this.defence.cutoff && fielder.id !== self.id) : undefined;
    if (relay && relay.position.distanceTo(this.bag) < reach) return throwTo(self, relay);
    const receiver = play.fielders.find((fielder) => fielder.id !== self.id && fielder.position.distanceTo(this.bag) <= BAG_REACH);
    if (receiver) return throwTo(self, receiver);
    return { direction: throwToward(self.position, this.bag, ACCURATE_POWER, self.stats.strength), power: ACCURATE_POWER };
  }

  /** Runs the ball at a runner standing still between bases, to tag them. */
  private chaseRunner(play: PlayState, self: FielderState): boolean {
    let best = Infinity;
    for (const runner of play.runners) {
      if (!offBag(runner)) continue;
      const distance = runner.position.distanceTo(self.position);
      if (distance >= best) continue;
      best = distance;
      this.goal.copy(runner.position);
    }
    return best < Infinity;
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
      const theirs = toBag(runner, next) / runner.speed;
      if (mine + SPARE < theirs && next > best) best = next;
    }
    if (best < 0) return false;
    bagPoint(best, this.goal);
    return true;
  }
}
