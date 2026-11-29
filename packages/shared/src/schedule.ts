import { z } from 'zod';
import { ROSTER_POSITIONS, rosterSchema } from './team.js';
import { legacySpelling } from './spelling.js';

const finite = z.number().finite();

/** Hours of the day a game can be booked at; the night ones only when the ballpark has its lights. */
export const GAME_SLOTS = { day: [10, 13, 16], night: [19, 21] } as const;

/** The hour a season game is booked at by preference: one a day, at night once the ballpark has its lights. */
export const SEASON_HOURS = { day: 16, night: 19, dayGame: 13 } as const;

/** Booking and missing games, in game hours; a game hour is a real minute at 1x. */
export const SCHEDULE = {
  /** From a scout's offer to the soonest start. */
  scoutLead: 2,
  /** From booking a season game to the soonest start. */
  seasonLead: 1,
  /** Share of the gaps between your season games that skip a day, a rest day with no season game. */
  restChance: 0.3,
  /** Share of season games under the lights played in the day instead, at the day game hour. */
  dayGameChance: 0.25,
  /** Booked games keep this far apart, about as long as a seven inning game runs at 1x. */
  gap: 6,
  /** After the start, or after the game before it ended, a game not started is missed. */
  window: 4,
  /** The HUD names the next game this long before it starts. */
  remind: 3,
} as const;

/** A game a scout booked you for: both teams, where you play and what it pays when it is played to the end. */
export const scoutedGameSchema = z.object({
  kind: z.literal('scouted'),
  id: z.number().int().min(0),
  /** Game seconds since the first day's midnight, as the clock's elapsed time. */
  start: finite.min(0),
  pay: finite.min(0),
  position: legacySpelling(z.enum(ROSTER_POSITIONS)),
  /** The scout's team, the home side you play for, and the visitors. */
  team: rosterSchema,
  opponent: rosterSchema,
});
export type ScoutedGame = z.infer<typeof scoutedGameSchema>;

/** One of your team's season games booked for a time; key is its index in the season, or the playoff. */
export const seasonSlotSchema = z.object({
  kind: z.literal('season'),
  id: z.number().int().min(0),
  start: finite.min(0),
  key: z.union([z.number().int().min(0), z.literal('playoff')]),
  /** Which of the team's seasons it belongs to, so a new season drops the old one's games. */
  season: z.number().int().min(0),
});
export type SeasonSlot = z.infer<typeof seasonSlotSchema>;

export const scheduledGameSchema = z.discriminatedUnion('kind', [scoutedGameSchema, seasonSlotSchema]);
export type ScheduledGame = z.infer<typeof scheduledGameSchema>;

/** Every game booked, and when the next scout may come. */
export const scheduleStateSchema = z.object({
  games: z.array(scheduledGameSchema).max(20).default([]),
  nextId: z.number().int().min(0).default(0),
  /** Game seconds since the first day's midnight before another scout can come. */
  nextScoutAt: finite.min(0).default(0),
  /** The game day of the last season game played, so the next is on a later day; null before any, as in older saves. */
  lastSeasonDay: z.number().int().min(0).nullable().default(null),
});
export type ScheduleState = z.infer<typeof scheduleStateSchema>;
