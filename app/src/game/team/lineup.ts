import { ROSTER_POSITIONS, type Roster, type TeamRatings } from '@owbs/shared';
import type { GameLineup } from '../practiceGame/GameLineup.js';
import type { GamePosition } from '../practiceGame/GamePosition.js';
import type { LineupPlayer } from '../practiceGame/LineupPlayer.js';

const RATING_STAT = 20;

/**
 * Ratings turned into the bots' knobs, each a straight line over 1 to 100, measured with whole simulated seasons so
 * equal teams score a few runs a game at every level and a team a level better wins about two games in three.
 */
export function lineupPlayer(ratings: Readonly<TeamRatings>): LineupPlayer {
  return {
    stats: { strength: 8 + 0.5 * ratings.arm, contact: RATING_STAT, speed: 12 + 0.3 * ratings.speed, control: RATING_STAT },
    range: 0.55 + 0.006 * ratings.fielding,
    batting: 30 + 0.7 * ratings.batting,
    power: 20 + 0.3 * ratings.batting,
    pitching: 1 + 0.9 * ratings.pitching,
  };
}

/** A roster as the game engine plays it, one rated player at each position. */
export function toLineup(roster: Readonly<Roster>): GameLineup {
  const players = {} as Record<GamePosition, LineupPlayer>;
  for (const position of ROSTER_POSITIONS) {
    const player = roster.players.find((candidate) => candidate.position === position);
    players[position] = lineupPlayer(player?.ratings ?? { batting: 1, fielding: 1, arm: 1, speed: 1, pitching: 1 });
  }
  return { name: roster.name, short: roster.short, players };
}
