import * as THREE from 'three';
import { SPRINT_SPEED } from '../Player.js';
import { BASE_PATH, INFIELD_SCALE } from '../ballpark/field.js';
import { ACCURATE_POWER } from '../ballpark/fielding/botThrows.js';
import { bagPoint } from '../ballpark/fielding/diamond.js';
import type { FielderState } from '../ballpark/fielding/FielderState.js';
import { THROW_RELEASE } from '../ballpark/fielding/FieldingPlay.js';
import type { PlayState } from '../ballpark/fielding/PlayState.js';
import type { RunnerController } from '../ballpark/fielding/RunnerController.js';
import type { RunnerIntent } from '../ballpark/fielding/RunnerIntent.js';
import type { RunnerState } from '../ballpark/fielding/RunnerState.js';
import { throwSpeed } from '../ballpark/fielding/throws.js';
import { runSpeedFactor } from '../stats/effects.js';
import { RELAY_REACH } from './bases.js';
import { chasePace, chaseReact } from './Defence.js';
import { isGamePosition } from './lineup.js';

const OFF_ON_FLY = 4;
/** Seconds to spare a runner wants before taking a base the ball could beat them to. */
export const RUN_MARGIN = 0.25;
const CARRY = 0.85;
/** Seconds a relay man takes to catch a throw in and send it on. */
const RELAY_TURN = 0.15;
const ON_BAG = 0.05;
const SCAN = 3;
const bag = new THREE.Vector3();
const spot = new THREE.Vector3();

function chaseSpeed(fielder: FielderState): number {
  const sprint = SPRINT_SPEED * runSpeedFactor(fielder.stats.speed);
  return isGamePosition(fielder.id) ? sprint * chasePace(fielder.id, fielder) : sprint;
}

/** Seconds until the first fielder could get to the loose or batted ball along its path at their chasing pace, and where; spot is set to it. */
function pickUp(play: PlayState, into: THREE.Vector3): number {
  const { ball } = play;
  const read = Math.max(0, play.clock - (play.contactAt ?? play.clock));
  const from = Math.max(0, Math.ceil((play.clock - ball.startAt) / ball.step));
  for (let n = from; n < ball.path.length; n += SCAN) {
    const point = ball.path[n];
    if (!point || point.y > 2) continue;
    const t = ball.startAt + n * ball.step - play.clock;
    for (const fielder of play.fielders) {
      const react = ball.kind === 'batted' && isGamePosition(fielder.id) ? Math.max(0, chaseReact(fielder.id, fielder) - read) : 0;
      if (Math.hypot(point.x - fielder.position.x, point.z - fielder.position.z) <= chaseSpeed(fielder) * Math.max(0, t - react) + fielder.reach) {
        into.copy(point);
        return t;
      }
    }
  }
  const last = ball.path[ball.path.length - 1];
  into.copy(last ?? ball.position);
  let wait = Infinity;
  for (const fielder of play.fielders) wait = Math.min(wait, fielder.position.distanceTo(into) / chaseSpeed(fielder));
  return wait;
}

/** Seconds a bot's throw takes over this distance, through the cutoff man when it is too far for one throw. */
export function throwTime(distance: number): number {
  const speed = throwSpeed(ACCURATE_POWER) * CARRY;
  return (distance <= RELAY_REACH ? THROW_RELEASE : 2 * THROW_RELEASE + RELAY_TURN) + distance / speed;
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
  return wait + throwTime(spot.distanceTo(bag));
}

/** Seconds a throw would take to base n from where the batted ball comes down, were it caught there. */
function fromLanding(play: PlayState, n: number): number {
  const { ball } = play;
  const point = ball.path[Math.min(ball.landing, ball.path.length - 1)];
  if (!point) return 0;
  bagPoint(n, bag);
  return throwTime(Math.hypot(point.x - bag.x, point.z - bag.z));
}

/**
 * A practice game runner, all by timing. On a ball in the air with fewer than two outs they wait on the bag when a
 * catch there would still let them tag up and advance, else stray off it; after a catch they retouch and go only if
 * they beat the throw. Otherwise forced runners and everyone with two outs run, the rest only when they beat the ball.
 */
export class GameRunnerBot implements RunnerController {
  private target: number | null = null;
  private tagReady: boolean | null = null;
  private tagging = false;

  constructor(private readonly outsBefore: number) {}

  think(play: PlayState, self: RunnerState): RunnerIntent {
    if (play.contactAt === null) return { goal: self.along };
    const home = self.base * BASE_PATH;
    const next = self.base + 1;
    if (play.hit === 'foul' && !play.caughtOnFly) return { goal: self.base === 0 ? self.along : home };
    if (play.caughtOnFly) {
      if (!this.tagging && !self.mustReturn && self.along <= home + ON_BAG) this.tagging = this.safe(play, self, next);
      return { goal: this.tagging ? next * BASE_PATH : home };
    }
    const kind = play.hit;
    if (this.outsBefore < 2 && (kind === 'fly' || kind === 'line' || kind === 'homeRun') && !play.landed) {
      if (self.base === 0) return { goal: BASE_PATH };
      this.tagReady ??= BASE_PATH / self.speed + RUN_MARGIN < fromLanding(play, next);
      return { goal: this.tagReady ? home : Math.max(self.along, home + OFF_ON_FLY * INFIELD_SCALE) };
    }
    const leader = self.forced || self.base === 0 || this.outsBefore === 2;
    if (this.target === null && !leader && play.clock < self.startAt) return { goal: self.along };
    if (this.target === null) this.target = leader || this.safe(play, self, next) ? next : self.base;
    const ahead = this.target + 1;
    if (this.target < 4 && self.touched >= this.target && this.clear(play, self, ahead) && this.safe(play, self, ahead)) this.target = ahead;
    return { goal: Math.min(this.target, 4) * BASE_PATH };
  }

  private safe(play: PlayState, self: RunnerState, n: number): boolean {
    if (n > 4 || !this.clear(play, self, n)) return false;
    return (n * BASE_PATH - self.along) / self.speed + RUN_MARGIN < ballTime(play, n);
  }

  /** True when no runner ahead is staying on or short of base n. */
  private clear(play: PlayState, self: RunnerState, n: number): boolean {
    return play.runners.every((runner) => runner.base <= self.base || runner.out || runner.scored || runner.goal >= Math.min(n, 4) * BASE_PATH + (n >= 4 ? -1 : 1) * 1e-3);
  }
}
