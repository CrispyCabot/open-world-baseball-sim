import * as THREE from 'three';
import { SPRINT_SPEED } from '../Player.js';
import { BASE_PATH, INFIELD_SCALE } from '../ballpark/field.js';
import { ACCURATE_POWER } from '../ballpark/fielding/botThrows.js';
import { bagPoint } from '../ballpark/fielding/diamond.js';
import { THROW_RELEASE } from '../ballpark/fielding/FieldingPlay.js';
import type { PlayState } from '../ballpark/fielding/PlayState.js';
import type { RunnerController } from '../ballpark/fielding/RunnerController.js';
import type { RunnerIntent } from '../ballpark/fielding/RunnerIntent.js';
import type { RunnerState } from '../ballpark/fielding/RunnerState.js';
import { throwSpeed } from '../ballpark/fielding/throws.js';
import { runSpeedFactor } from '../stats/effects.js';

/** A catch further out than this, on a regulation infield, lets a runner on third tag up and score. */
const DEEP = 40;
const OFF_ON_FLY = 4;
/** Seconds to spare a runner wants before taking a base the ball could beat them to. */
const MARGIN = 0.25;
const CARRY = 0.85;
const SCAN = 3;
const bag = new THREE.Vector3();
const spot = new THREE.Vector3();

/** Seconds until the first fielder could get to the loose or batted ball along its path, and where; spot is set to it. */
function pickUp(play: PlayState, into: THREE.Vector3): number {
  const { ball } = play;
  const from = Math.max(0, Math.ceil((play.clock - ball.startAt) / ball.step));
  for (let n = from; n < ball.path.length; n += SCAN) {
    const point = ball.path[n];
    if (!point || point.y > 2) continue;
    const t = ball.startAt + n * ball.step - play.clock;
    for (const fielder of play.fielders) {
      if (Math.hypot(point.x - fielder.position.x, point.z - fielder.position.z) <= SPRINT_SPEED * runSpeedFactor(fielder.stats.speed) * t + fielder.reach) {
        into.copy(point);
        return t;
      }
    }
  }
  const last = ball.path[ball.path.length - 1];
  into.copy(last ?? ball.position);
  let wait = Infinity;
  for (const fielder of play.fielders) wait = Math.min(wait, fielder.position.distanceTo(into) / (SPRINT_SPEED * runSpeedFactor(fielder.stats.speed)));
  return wait;
}

/** Seconds until the ball could be on base n: thrown from where it is held, will be caught, or can be picked up. */
function ballTime(play: PlayState, n: number): number {
  const { ball } = play;
  bagPoint(n, bag);
  const holder = ball.holder ? play.fielders.find((fielder) => fielder.id === ball.holder) : undefined;
  let wait = 0;
  if (holder) spot.copy(holder.position);
  else if (ball.kind === 'thrown') {
    const end = ball.path[Math.min(ball.landing, ball.path.length - 1)];
    if (end) spot.copy(end);
    wait = Math.max(0, ball.startAt + ball.landing * ball.step - play.clock);
  } else wait = pickUp(play, spot);
  spot.y = 0;
  return wait + THROW_RELEASE + spot.distanceTo(bag) / (throwSpeed(ACCURATE_POWER) * CARRY);
}

/**
 * A practice game runner: on a fly with fewer than two outs they stray and go back on a catch (tagging from third on
 * a deep one); otherwise forced runners and everyone with two outs run, the rest only when they beat the ball.
 */
export class GameRunnerBot implements RunnerController {
  private target: number | null = null;
  private tagUp: boolean | null = null;

  constructor(private readonly outsBefore: number) {}

  think(play: PlayState, self: RunnerState): RunnerIntent {
    if (play.contactAt === null) return { goal: self.along };
    const home = self.base * BASE_PATH;
    if (play.hit === 'foul' && !play.caughtOnFly) return { goal: self.base === 0 ? self.along : home };
    if (play.caughtOnFly) {
      this.tagUp ??= self.base === 3 && Math.hypot(play.ball.position.x, play.ball.position.z) > DEEP * INFIELD_SCALE;
      return { goal: this.tagUp && !self.mustReturn ? 4 * BASE_PATH : home };
    }
    const flyUp = this.outsBefore < 2 && (play.hit === 'fly' || play.hit === 'homeRun') && !play.landed;
    if (flyUp) return { goal: self.base === 0 ? BASE_PATH : Math.max(self.along, home + OFF_ON_FLY * INFIELD_SCALE) };
    const leader = self.forced || self.base === 0 || this.outsBefore === 2;
    if (this.target === null && !leader && play.clock < self.startAt) return { goal: self.along };
    if (this.target === null) this.target = leader || this.safe(play, self, self.base + 1) ? self.base + 1 : self.base;
    const next = this.target + 1;
    if (this.target < 4 && self.touched >= this.target && this.clear(play, self, next) && this.safe(play, self, next)) this.target = next;
    return { goal: Math.min(this.target, 4) * BASE_PATH };
  }

  private safe(play: PlayState, self: RunnerState, n: number): boolean {
    if (n > 4 || !this.clear(play, self, n)) return false;
    return (n * BASE_PATH - self.along) / self.speed + MARGIN < ballTime(play, n);
  }

  /** True when no runner ahead is staying on or short of base n. */
  private clear(play: PlayState, self: RunnerState, n: number): boolean {
    return play.runners.every((runner) => runner.base <= self.base || runner.out || runner.scored || runner.goal >= Math.min(n, 4) * BASE_PATH + (n >= 4 ? -1 : 1) * 1e-3);
  }
}
