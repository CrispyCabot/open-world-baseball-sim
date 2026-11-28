import { BASE_PATH } from '../field.js';
import type { PlayState } from './PlayState.js';
import type { RunnerController } from './RunnerController.js';
import type { RunnerIntent } from './RunnerIntent.js';
import type { RunnerState } from './RunnerState.js';

/**
 * A runner who reads the batted ball: on the ground everyone takes one base; in the air the batter runs to
 * first, the others go halfway, come back if it is caught and take the next base if it drops.
 */
export class RunnerBot implements RunnerController {
  think(play: PlayState, self: RunnerState): RunnerIntent {
    if (play.contactAt === null) return { goal: self.along };
    const bag = self.base * BASE_PATH;
    if (self.base === 0) return { goal: BASE_PATH };
    const inAir = play.hit !== 'ground' && !play.landed;
    if (play.caughtOnFly) return { goal: bag };
    if (inAir) return { goal: bag + BASE_PATH / 2 };
    return { goal: bag + BASE_PATH };
  }
}
