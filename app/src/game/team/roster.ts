import {
  MAX_LEVEL,
  MAX_RATING,
  MIN_LEVEL,
  MIN_RATING,
  RATING_SPREAD,
  ROSTER_POSITIONS,
  TEAM_RATINGS,
  levelRating,
  type Roster,
  type RosterPosition,
  type StadiumTier,
  type TeamPlayer,
  type TeamRatings,
} from '@owbs/shared';
import { pick } from '../random.js';
import { FIRST_NAMES, LAST_NAMES, LEAGUE_NICKNAMES, LEAGUE_TOWNS, PLAYER_TEAM_NAME, PLAYER_TEAM_SHORT } from './names.js';

function clampRating(value: number): number {
  return Math.round(Math.min(MAX_RATING, Math.max(MIN_RATING, value)));
}

function playerName(): string {
  return `${pick(Math.random, FIRST_NAMES)} ${pick(Math.random, LAST_NAMES)}`;
}

/** A new player at a level: every rating near the level's average, a few points either way. */
export function makePlayer(position: RosterPosition, level: number, name = playerName()): TeamPlayer {
  const ratings = {} as TeamRatings;
  for (const rating of TEAM_RATINGS) ratings[rating] = clampRating(levelRating(level) + (Math.random() * 2 - 1) * RATING_SPREAD);
  return { name, position, level, ratings };
}

/** One level of training: every rating rises by the gap between this level's average and the next. */
export function trained(player: TeamPlayer): TeamPlayer {
  if (player.level >= MAX_LEVEL) return player;
  const gain = levelRating(player.level + 1) - levelRating(player.level);
  const ratings = {} as TeamRatings;
  for (const rating of TEAM_RATINGS) ratings[rating] = clampRating(player.ratings[rating] + gain);
  return { ...player, level: player.level + 1, ratings };
}

/** The team that comes with the ballpark: nine new players at the lowest level. */
export function starterRoster(): Roster {
  return { name: PLAYER_TEAM_NAME, short: PLAYER_TEAM_SHORT, players: ROSTER_POSITIONS.map((position) => makePlayer(position, MIN_LEVEL)) };
}

/** A bot team for a tier's league round a level, each player a level either side of it at most; names not in `taken`. */
export function botRoster(tier: StadiumTier, level: number, taken: Set<string>): Roster {
  const towns = LEAGUE_TOWNS[tier].filter((town) => !taken.has(town));
  const nicknames = LEAGUE_NICKNAMES[tier].filter((nickname) => !taken.has(nickname));
  const town = pick(Math.random, towns.length > 0 ? towns : LEAGUE_TOWNS[tier]);
  const nickname = pick(Math.random, nicknames.length > 0 ? nicknames : LEAGUE_NICKNAMES[tier]);
  taken.add(town);
  taken.add(nickname);
  const players = ROSTER_POSITIONS.map((position) => {
    const own = Math.round(level + Math.random() - 0.5);
    return makePlayer(position, Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, own)));
  });
  return { name: `${town} ${nickname}`, short: nickname.slice(0, 3).toUpperCase(), players };
}
