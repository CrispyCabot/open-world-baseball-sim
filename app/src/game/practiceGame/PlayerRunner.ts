import type { Input } from '../Input.js';
import { BASE_PATH } from '../ballpark/field.js';
import type { PlayState } from '../ballpark/fielding/PlayState.js';
import type { RunnerController } from '../ballpark/fielding/RunnerController.js';
import type { RunnerIntent } from '../ballpark/fielding/RunnerIntent.js';
import type { RunnerState } from '../ballpark/fielding/RunnerState.js';

const PUSH = 0.5;
const EPS = 1e-3;

/**
 * The player on the bases. The batter runs to first, a forced runner goes once the ball is on the ground and a runner
 * still at their lead steps back after a catch; every other base is the player's call: forward takes the next base
 * (again for one more), back stops at the next base or goes back to the last one touched.
 */
export class PlayerRunner implements RunnerController {
  private target: number | null = null;
  private started = false;
  private lastY = 0;

  constructor(private readonly input: Input) {}

  reset() {
    this.target = null;
    this.started = false;
    this.input.takeRun();
  }

  think(play: PlayState, self: RunnerState): RunnerIntent {
    if (play.contactAt === null) return { goal: self.along };
    if (!this.started) {
      this.started = true;
      this.lastY = this.input.move().y;
      this.input.takeRun();
      if (self.base === 0) this.target = 1;
    }
    if (play.hit === 'foul' && !play.caughtOnFly) return { goal: self.base === 0 ? self.along : self.base * BASE_PATH };
    const grounded = play.hit === 'ground' || play.landed;
    if (this.target === null && self.forced && grounded) this.target = self.base + 1;
    if (this.target === null && self.mustReturn) this.target = self.base;
    const press = this.press();
    if (press > 0) this.advance(self);
    else if (press < 0) this.retreat(self);
    return { goal: this.target === null ? self.along : this.target * BASE_PATH };
  }

  /** +1 for a new push forward, -1 back, 0 for none: a key or the stick crossing halfway, or a touch button. */
  private press(): number {
    const y = this.input.move().y;
    const before = this.lastY;
    this.lastY = y;
    const tapped = this.input.takeRun();
    if (tapped !== 0) return tapped;
    if (y > PUSH && before <= PUSH) return 1;
    if (y < -PUSH && before >= -PUSH) return -1;
    return 0;
  }

  private ahead(self: RunnerState): number {
    return Math.min(4, Math.floor((self.along + EPS) / BASE_PATH) + 1);
  }

  private going(self: RunnerState): boolean {
    return this.target !== null && this.target * BASE_PATH > self.along + EPS;
  }

  private advance(self: RunnerState) {
    this.target = this.going(self) && this.target !== null ? Math.min(4, this.target + 1) : this.ahead(self);
  }

  private retreat(self: RunnerState) {
    const ahead = this.ahead(self);
    if (this.going(self) && this.target !== null && this.target > ahead) this.target = ahead;
    else if (self.mustReturn) this.target = self.base;
    else if (self.touched > 0) this.target = self.touched;
  }
}
