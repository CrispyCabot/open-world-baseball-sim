import type { BattedBall } from './BattedBall.js';

/** What a batter did with a pitch: a take, a swing and a miss, or a swing that put the ball in play or foul. */
export interface SwingDecision {
  swing: boolean;
  /** Seconds the bat came through square after the ball reached the contact plane; negative is early. */
  timing: number;
  /** The ball off the bat, or null for a take or a miss. */
  batted: BattedBall | null;
  /** How well the bat met it, 0 to 1, for the sound of the contact. */
  quality?: number;
}
