import type * as THREE from 'three';
import { BASE_PATH } from '../ballpark/field.js';
import type { PlayState } from '../ballpark/fielding/PlayState.js';
import type { RunnerState } from '../ballpark/fielding/RunnerState.js';

/** Past this many base paths from home a fielder with the ball throws it in, and the play is not over while it is out there. */
const INFIELD_EDGE = 1.6;
/** A runner standing further than this past their last bag is caught between bases, not safe on one. */
const OFF_BAG = 2.2;
const AT_BAG = 1;
/** Metres a bot's throw carries on a line; a longer one goes to the cutoff man. */
export const RELAY_REACH = 58;

export function outfield(point: THREE.Vector3): boolean {
  return Math.hypot(point.x, point.z) > INFIELD_EDGE * BASE_PATH;
}

/** True while a runner stands still between bases, out of reach of any bag; a free runner has to be on a bag of their own. */
export function offBag(runner: RunnerState): boolean {
  if (runner.out || runner.scored || Math.abs(runner.goal - runner.along) > 1e-3) return false;
  if (runner.free) return !runner.onBag;
  return runner.along - runner.touched * BASE_PATH > OFF_BAG;
}

/** The base a runner is on or running to: their goal's bag, never behind the last one they touched. */
export function aimBase(runner: RunnerState): number {
  return Math.min(4, Math.max(runner.touched, Math.floor((runner.goal + AT_BAG) / BASE_PATH)));
}

/** The base ahead of the lead runner still on the bases, where a ball coming in keeps everyone from taking another; null with nobody left. */
export function holdBase(play: PlayState): number | null {
  let best: number | null = null;
  for (const runner of play.runners) {
    if (runner.out || runner.scored || play.clock < runner.startAt) continue;
    const aim = aimBase(runner);
    if (aim < 4 && (best === null || aim + 1 > best)) best = aim + 1;
  }
  return best;
}
