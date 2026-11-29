import type { GameLineup } from './GameLineup.js';
import type { GameScore } from './GameScore.js';

/** A season game handed to the practice game: both lineups, how long it may run and who to tell when it ends. */
export interface SeasonGameSetup {
  lineups: readonly [GameLineup, GameLineup];
  scheduled: number;
  lastInning: number;
  /** "Game 3 of 6" or "Playoff". */
  title: string;
  playoff: boolean;
  /** Called once with the score when the game ends or is left; a score not yet over is simulated to the end. */
  finish: (score: GameScore) => void;
}
