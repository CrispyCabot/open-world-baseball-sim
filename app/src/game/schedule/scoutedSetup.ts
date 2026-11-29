import { SEASON_INNINGS, SEASON_LAST_INNING, type ScoutedGame } from '@owbs/shared';
import type { GameScore } from '../practiceGame/GameScore.js';
import type { SeasonGameSetup } from '../practiceGame/SeasonGameSetup.js';
import { toLineup } from '../team/lineup.js';

/** A scouted game set up like a season game, the scout's team at home on your side; `done` hears the score once, over or left early. */
export function scoutedSetup(game: ScoutedGame, done: (score: GameScore) => void): SeasonGameSetup {
  let finished = false;
  return {
    lineups: [toLineup(game.opponent), toLineup(game.team)],
    scheduled: SEASON_INNINGS,
    lastInning: SEASON_LAST_INNING,
    title: 'Scouted game',
    kind: 'scouted',
    finish: (score) => {
      if (finished) return;
      finished = true;
      done(score);
    },
  };
}
