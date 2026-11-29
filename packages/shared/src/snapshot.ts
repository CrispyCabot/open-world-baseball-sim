import { z } from 'zod';
import { appearanceSchema } from './appearance.js';
import { concessionsStateSchema } from './concessionsState.js';
import { crimeStateSchema } from './crime.js';
import { DRILLS, PROPERTIES, SPECIAL_CARS } from './economy.js';
import { DEFAULT_GAME_MODE, GAME_MODES } from './gameModes.js';
import { homesStateSchema } from './homes.js';
import { playerStatsSchema } from './playerStats.js';
import { storesStateSchema } from './storesState.js';
import { scheduleStateSchema } from './schedule.js';
import { legacySpelling } from './spelling.js';
import { teamStateSchema } from './team.js';
import { thievingStateSchema } from './thieving.js';
import { FACILITIES, PLOTS, STADIUM_LAYOUT, STADIUM_TIERS, TIER_PLOTS, tierIndex, type Plot } from './stadium.js';

const finite = z.number().finite();

export const SNAPSHOT_VERSION = 1;
export const MIN_DIFFICULTY = 1;
export const MAX_DIFFICULTY = 100;
export const DEFAULT_DIFFICULTY = 25;
/** Manual throws go where the player aims them; automatic throws go straight to the fielder picked. */
export const THROW_MODES = ['manual', 'automatic'] as const;
export type ThrowMode = (typeof THROW_MODES)[number];

const difficulty = z.number().int().min(MIN_DIFFICULTY).max(MAX_DIFFICULTY).default(DEFAULT_DIFFICULTY);

/** A crumple pressed into a vehicle, in the local space of its cab or trailer. */
export const dentSchema = z.object({
  trailer: z.boolean(),
  x: finite,
  y: finite,
  z: finite,
  dx: finite,
  dz: finite,
  depth: finite.min(0),
  radius: finite.min(0),
});
export type DentRecord = z.infer<typeof dentSchema>;

export const MAX_SAVED_DENTS = 12;

export const vehiclePoseSchema = z.object({
  id: z.number().int().min(0),
  x: finite,
  y: finite,
  z: finite,
  heading: finite,
  damage: finite.min(0).max(100).default(0),
  wrecked: z.boolean().default(false),
  dents: z.array(dentSchema).max(MAX_SAVED_DENTS).default([]),
  /** Taken from the curb and not yet the player's, so getting back in is not another theft. */
  stolen: z.boolean().default(false),
});
export type VehiclePose = z.infer<typeof vehiclePoseSchema>;

export const batStateSchema = z.object({
  place: z.enum(['rack', 'ground', 'held']),
  x: finite,
  y: finite,
  z: finite,
  heading: finite,
});
export type BatState = z.infer<typeof batStateSchema>;

/** The ballpark's tier, the city plots bought for it, its facilities and whether its lights are on. */
export const stadiumStateSchema = z.object({
  tier: z.enum(STADIUM_TIERS).default('sandlot'),
  plots: z.array(legacySpelling(z.enum(PLOTS))).default([]),
  facilities: z.array(z.enum(FACILITIES)).default([]),
  lightsOn: z.boolean().default(false),
  layout: z.number().int().min(1).default(1),
});
export type StadiumState = z.infer<typeof stadiumStateSchema>;

const OLD_MINOR_PLOTS: [Plot, Plot][] = [
  ['westNorth', 'centerWest'],
  ['westSouth', 'centerEast'],
];

/**
 * Brings a stadium saved in an older plot layout up to date: a built tier owns every plot it now needs, and west plots
 * bought towards Minor Leagues before layout 2 move to the center field plots that Minor Leagues needs now.
 */
export function migrateStadium(state: StadiumState): StadiumState {
  if (state.layout >= STADIUM_LAYOUT) return state;
  const built = tierIndex(state.tier);
  let plots = [...state.plots];
  if (state.layout < 2 && built < tierIndex('minorLeagues')) plots = plots.map((plot) => OLD_MINOR_PLOTS.find(([old]) => old === plot)?.[1] ?? plot);
  for (const [tier, needed] of Object.entries(TIER_PLOTS)) {
    if (tierIndex(tier as keyof typeof TIER_PLOTS) <= built) plots.push(...needed);
  }
  return { ...state, plots: [...new Set(plots)], layout: STADIUM_LAYOUT };
}

export const DAY_SECONDS = 86_400;

/** The game clock: the time of day, how many days have passed and whether time runs on its own. */
export const clockStateSchema = z.object({
  secondsOfDay: finite.min(0).max(DAY_SECONDS),
  day: z.number().int().min(0).default(0),
  automatic: z.boolean().default(true),
});
export type ClockState = z.infer<typeof clockStateSchema>;

/** Everything needed to put a game back exactly where it was saved. */
export const snapshotSchema = z.object({
  version: z.literal(SNAPSHOT_VERSION),
  mode: z.enum(GAME_MODES).default(DEFAULT_GAME_MODE),
  /** Lays out the city for this game; null, as in every save made before seeds, is the classic city. */
  citySeed: z.number().int().min(0).max(0xffffffff).nullable().default(null),
  money: finite.min(0),
  owned: z.array(z.enum(PROPERTIES)),
  specialCars: z.array(z.enum(SPECIAL_CARS)).default([]),
  practiceSecondsLeft: finite.min(0),
  practicing: z.boolean(),
  drill: z.enum(DRILLS).default('batting'),
  player: z.object({ x: finite, y: finite, z: finite, heading: finite }),
  camera: z.object({ yaw: finite, pitch: finite, distance: finite }),
  driving: z.number().int().min(0).nullable(),
  vehicles: z.array(vehiclePoseSchema).max(500),
  bat: batStateSchema,
  night: z.boolean(),
  clock: clockStateSchema.optional(),
  minimap: z.boolean(),
  difficulty,
  groundBallDifficulty: difficulty,
  flyBallDifficulty: difficulty,
  pitchingDifficulty: difficulty,
  throwMode: z.enum(THROW_MODES).default('manual'),
  stadium: stadiumStateSchema.prefault({}),
  playerStats: playerStatsSchema.prefault({}),
  stores: storesStateSchema.prefault({}),
  homes: homesStateSchema.prefault({}),
  /** The team that came with the ballpark; saves from before teams get a starter team when they own the ballpark. */
  team: teamStateSchema.optional(),
  concessions: concessionsStateSchema.prefault({}),
  appearance: appearanceSchema.prefault({}),
  crime: crimeStateSchema.prefault({}),
  /** Thieving XP; saves from before the skill start at level 1. */
  thieving: thievingStateSchema.prefault({}),
  /** Booked games: scouted ones and the season's, with when the next scout may come. */
  schedule: scheduleStateSchema.prefault({}),
  stats: z.object({ homeRuns: z.number().int().min(0), longestHomeRunFeet: z.number().int().min(0) }),
  playSeconds: finite.min(0),
});
export type Snapshot = z.infer<typeof snapshotSchema>;
