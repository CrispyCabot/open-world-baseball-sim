import type { HitKind } from '../HitResult.js';
import type { BallState } from './BallState.js';
import type { CatchZone } from './CatchZone.js';
import type { FielderState } from './FielderState.js';
import type { PlayEvent } from './PlayEvent.js';
import type { RunnerState } from './RunnerState.js';

/** Everything about one play as plain data: rendering reads it, controllers read it, only FieldingPlay changes it. */
export interface PlayState {
  clock: number;
  /** Play clock at contact, or null before the ball is hit. */
  contactAt: number | null;
  /** How the batted ball was classified at contact. */
  hit: HitKind | null;
  /** True once the batted ball has touched the ground without being caught. */
  landed: boolean;
  caughtOnFly: boolean;
  /** True once the batted ball has cleared the outfield wall out of every fielder's reach; every runner scores. */
  homeRun: boolean;
  /** The circle a fielder has to touch to catch the batted ball on the fly, when the drill draws one. */
  zone: CatchZone | null;
  ball: BallState;
  fielders: FielderState[];
  runners: RunnerState[];
  outs: number;
  runs: number;
  events: PlayEvent[];
}
