import * as THREE from 'three';
import { BASE_PATH } from '../field.js';
import { BAG_REACH, bagPoint } from './diamond.js';
import type { FielderState } from './FielderState.js';
import { THROW_RELEASE } from './FieldingPlay.js';
import type { PlayState } from './PlayState.js';
import type { ThrowIntent } from './ThrowIntent.js';
import { throwSpeed, throwToward } from './throws.js';

/** Bots, and automatic throws, throw at this power: firm enough for any base from the outfield. */
export const ACCURATE_POWER = 0.85;
/** How much of a throw's release speed it averages on the way, for judging whether it beats a runner. */
const CARRY = 0.85;

const bag = new THREE.Vector3();

/** An accurate throw from `from` to whoever is at `to`, arriving at chest height. */
export function throwTo(from: FielderState, to: FielderState): ThrowIntent {
  return { direction: throwToward(from.position, to.position, ACCURATE_POWER, from.stats.strength), power: ACCURATE_POWER };
}

/**
 * A bot's choice with the ball: the lead runner who can still be put out, thrown to whoever covers the bag that
 * runner is running to, ahead or back, when the throw gets there first. Null holds the ball, as it does while a
 * runner is still coming to this fielder's own bag to be tagged. Deterministic: it reads only the play.
 */
export function chooseThrow(play: PlayState, self: FielderState): ThrowIntent | null {
  let best: { base: number; receiver: FielderState } | null = null;
  let waiting = false;
  for (const runner of play.runners) {
    if (runner.out || runner.scored || play.clock < runner.startAt) continue;
    const ahead = runner.goal > runner.along + 1e-3;
    const back = runner.goal < runner.along - 1e-3;
    const base = runner.mustReturn ? runner.base : ahead ? runner.touched + 1 : back ? runner.touched : null;
    if (base === null) continue;
    bagPoint(base, bag);
    if (self.position.distanceTo(bag) <= BAG_REACH) {
      waiting = true;
      continue;
    }
    const receiver = play.fielders.find((fielder) => fielder.id !== self.id && fielder.position.distanceTo(bag) <= BAG_REACH);
    if (!receiver) continue;
    const runnerTime = Math.abs(base * BASE_PATH - runner.along) / runner.speed;
    const distance = Math.hypot(receiver.position.x - self.position.x, receiver.position.z - self.position.z);
    const throwTime = THROW_RELEASE + distance / (throwSpeed(ACCURATE_POWER, self.stats.strength) * CARRY);
    if (throwTime >= runnerTime) continue;
    if (!best || base > best.base) best = { base, receiver };
  }
  return best && !waiting ? throwTo(self, best.receiver) : null;
}
