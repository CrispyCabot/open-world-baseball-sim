import { z } from 'zod';
import { teamMomentumSchema } from './momentum.js';
import { legacySpelling } from './spelling.js';
import { STADIUM_TIERS, type StadiumTier } from './stadium.js';

/** The nine positions of a team, which are also the practice game's fielder ids. */
export const ROSTER_POSITIONS = ['pitcher', 'catcher', 'firstBase', 'secondBase', 'thirdBase', 'shortstop', 'leftField', 'centerField', 'rightField'] as const;
export type RosterPosition = (typeof ROSTER_POSITIONS)[number];

export const TEAM_RATINGS = ['batting', 'fielding', 'arm', 'speed', 'pitching'] as const;
export type TeamRating = (typeof TEAM_RATINGS)[number];

export const RATING_NAMES: Record<TeamRating, string> = {
  batting: 'Batting',
  fielding: 'Fielding',
  arm: 'Arm',
  speed: 'Speed',
  pitching: 'Pitching',
};

export const RATING_BLURBS: Record<TeamRating, string> = {
  batting: 'How well they read a pitch, time the swing and how hard they hit it.',
  fielding: 'How quickly they read a batted ball and how fast they go after it.',
  arm: 'How hard they throw, so how fast the ball gets to a base.',
  speed: 'How fast they run the bases and cover ground in the field.',
  pitching: 'How fast they throw, how they mix pitches and how well they hit the corners. Only the pitcher pitches.',
};

export const MIN_RATING = 1;
export const MAX_RATING = 100;
export const MIN_LEVEL = 1;
export const MAX_LEVEL = 10;

/** The rating a player of this level averages; each player is a little better or worse at each part of the game. */
export function levelRating(level: number): number {
  return 5 + (level - 1) * 10;
}

/** How far each of a new player's ratings may land from their level's average, either way. */
export const RATING_SPREAD = 8;

/** Season games are this many innings, with extra innings after a tie up to SEASON_LAST_INNING. */
export const SEASON_INNINGS = 7;
export const SEASON_LAST_INNING = 10;
/** Your team and three bots, each meeting each of the others twice, then one playoff game between the top two. */
export const SEASON_TEAMS = 4;
export const SEASON_MEETINGS = 2;

/** The levels of the three bot teams in a season at each ballpark tier, weakest first. */
export const OPPONENT_LEVELS: Record<StadiumTier, readonly [number, number, number]> = {
  sandlot: [1, 1.5, 2],
  highSchool: [2, 2.5, 3],
  college: [3, 3.5, 4.5],
  minorLeagues: [4.5, 5, 6],
  majorLeagues: [6, 7, 8],
  spaceLeagues: [8, 9, 10],
};

const rating = z.number().finite().min(MIN_RATING).max(MAX_RATING);

export const teamRatingsSchema = z.object({ batting: rating, fielding: rating, arm: rating, speed: rating, pitching: rating });
export type TeamRatings = z.infer<typeof teamRatingsSchema>;

export const teamPlayerSchema = z.object({
  name: z.string().min(1).max(40),
  position: legacySpelling(z.enum(ROSTER_POSITIONS)),
  level: z.number().int().min(MIN_LEVEL).max(MAX_LEVEL),
  ratings: teamRatingsSchema,
});
export type TeamPlayer = z.infer<typeof teamPlayerSchema>;

/** A team's name, its three-letter scoreboard name and one player at each position. */
export const rosterSchema = z.object({
  name: z.string().min(1).max(40),
  short: z.string().min(1).max(4),
  players: z.array(teamPlayerSchema).length(ROSTER_POSITIONS.length),
});
export type Roster = z.infer<typeof rosterSchema>;

/** A finished game's runs, by the team index of each side. */
export const gameResultSchema = z.object({ away: z.number().int().min(0), home: z.number().int().min(0), innings: z.number().int().min(1) });
export type GameResult = z.infer<typeof gameResultSchema>;

/** One game of a season between two of its teams by index (0 is yours), with its result once played. */
export const seasonGameSchema = z.object({
  away: z.number().int().min(0).max(SEASON_TEAMS - 1),
  home: z.number().int().min(0).max(SEASON_TEAMS - 1),
  result: gameResultSchema.nullable(),
});
export type SeasonGame = z.infer<typeof seasonGameSchema>;

/**
 * A season at a ballpark tier: the bot teams (indexes 1 to 3; 0 is yours), every regular season game in order, the
 * playoff once the regular season is over, a coin flip order for ties and the champion once the playoff is played.
 */
export const seasonSchema = z.object({
  tier: z.enum(STADIUM_TIERS),
  opponents: z.array(rosterSchema).length(SEASON_TEAMS - 1),
  games: z.array(seasonGameSchema),
  playoff: seasonGameSchema.nullable(),
  coin: z.array(z.number().int().min(0).max(SEASON_TEAMS - 1)).length(SEASON_TEAMS),
  champion: z.number().int().min(0).max(SEASON_TEAMS - 1).nullable(),
});
export type Season = z.infer<typeof seasonSchema>;

/** The player's team: its roster, the season under way or last played, the tiers whose championship it has won and its momentum. */
export const teamStateSchema = z.object({
  roster: rosterSchema,
  season: seasonSchema.nullable().default(null),
  championships: z.array(z.enum(STADIUM_TIERS)).default([]),
  seasons: z.number().int().min(0).default(0),
  momentum: teamMomentumSchema.prefault({}),
});
export type TeamState = z.infer<typeof teamStateSchema>;
