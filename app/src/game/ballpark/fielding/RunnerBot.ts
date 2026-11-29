import { BASE_PATH, INFIELD_SCALE } from '../field.js';
import type { PlayState } from './PlayState.js';
import type { RunnerController } from './RunnerController.js';
import type { RunnerIntent } from './RunnerIntent.js';
import type { RunnerState } from './RunnerState.js';

/** The ball is in the outfield past this many metres from home on a regulation infield, scaled with the one in use; runners then take an extra base. */
const DEEP = 40;
const EXTRA_BASES = 1;
/** Metres off the bag a runner strays while a fly is up, close enough to get back on a catch. */
const OFF_ON_FLY = 4;

function deep(play: PlayState): boolean {
  return Math.hypot(play.ball.position.x, play.ball.position.z) > DEEP * INFIELD_SCALE;
}

/**
 * A runner who reads the batted ball. While a fly is up the batter runs to first and the others stray a few
 * steps; on a catch they go back, and a runner on third tags up and runs home when the catch is in the outfield.
 * On the ground everyone takes a base, and a runner already on base takes one more on reaching it while the
 * ball is still deep in the outfield. The batter stops at first.
 */
export class RunnerBot implements RunnerController {
  private target: number | null = null;
  private tagUp: boolean | null = null;

  think(play: PlayState, self: RunnerState): RunnerIntent {
    if (play.contactAt === null) return { goal: self.along };
    const bag = self.base * BASE_PATH;
    if (self.base === 0) return { goal: BASE_PATH };
    if (play.caughtOnFly) {
      this.tagUp ??= self.base === 3 && deep(play);
      return { goal: this.tagUp && !self.mustReturn ? 4 * BASE_PATH : bag };
    }
    if (play.hit !== 'ground' && !play.landed) return { goal: Math.max(self.along, bag + OFF_ON_FLY) };
    this.target ??= self.base + 1;
    if (self.touched >= this.target && deep(play) && this.target < Math.min(4, self.base + 1 + EXTRA_BASES)) this.target++;
    return { goal: this.target * BASE_PATH };
  }
}
