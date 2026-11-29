import type { PlayState } from '../ballpark/fielding/PlayState.js';
import type { RunnerState } from '../ballpark/fielding/RunnerState.js';

const BAGS = ['home', 'first', 'second', 'third', 'home'];
const SLIDE = '{dive} to slide';

/** What the player on the bases should do next, read from their runner: the next bag to touch, a retouch, or the trot. */
export function runningPrompt(play: PlayState, runner: RunnerState): string {
  if (runner.out) return 'Out';
  if (runner.scored) return 'Safe at home, a run scores';
  const next = BAGS[Math.min(4, runner.touched + 1)] ?? 'home';
  if (play.homeRun) return `Home run! Round the bases, touching every bag: ${next} next`;
  if (runner.mustReturn) return `Caught: go back and touch ${BAGS[runner.touched] ?? 'your base'} before you can run`;
  if (runner.overrun && runner.touched === 1) return `Safe at first: running through the bag is allowed. Make for second, or come back to first. ${SLIDE}`;
  if (runner.onBag) return `Safe at ${BAGS[runner.touched] ?? 'the bag'}. Run for ${next}, or stay on the bag. ${SLIDE}`;
  if (runner.touched < 1) return `Run to first. ${SLIDE}`;
  return `Run to ${next}, or back to ${BAGS[runner.touched] ?? 'your bag'}. ${SLIDE}`;
}
