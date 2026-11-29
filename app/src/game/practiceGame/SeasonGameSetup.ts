import type { GameKind } from '@owbs/shared';
import type { GameLineup } from './GameLineup.js';
import type { GameScore } from './GameScore.js';

/** A season, playoff or scouted game handed to the practice game: both lineups, how long it may run and who to tell when it ends. */
export interface SeasonGameSetup {
  lineups: readonly [GameLineup, GameLineup];
  scheduled: number;
  lastInning: number;
  /** "Game 3 of 6", "Playoff" or "Scouted game". */
  title: string;
  kind: Exclude<GameKind, 'practice'>;
  /** Called with the score when the game ends or is left: a season game not yet over is simulated to the end, a scouted one pays nothing. */
  finish: (score: GameScore) => void;
}
