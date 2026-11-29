import type { Facility, Plot, StadiumTier } from './stadium.js';
import { MAX_LEVEL } from './team.js';

/** Sandbox begins with enough to buy everything in the game; Standard begins small, so the rest is earned. */
export const SANDBOX_STARTING_MONEY = 10_000_000;
export const STANDARD_STARTING_MONEY = 15_000;

/** One block of practice time, bought at the board and usable by every drill. */
export const PRACTICE_PRICE = 50;
export const PRACTICE_MINUTES = 10;

export const DRILLS = ['batting', 'groundBalls', 'flyBalls', 'pitching'] as const;
export type Drill = (typeof DRILLS)[number];

export const BALLPARK_PRICE = 250_000;

export const PROPERTIES = ['ballpark'] as const;
export type Property = (typeof PROPERTIES)[number];

export const PROPERTY_PRICES: Record<Property, number> = { ballpark: BALLPARK_PRICE };

/** Cars that a Standard game has to buy before they can be driven; each is also a fleet vehicle kind. */
export const SPECIAL_CARS = ['superCar'] as const;
export type SpecialCar = (typeof SPECIAL_CARS)[number];

export const SPECIAL_CAR_PRICES: Record<SpecialCar, number> = { superCar: 400_000 };

export function formatMoney(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

export const TIER_PRICES: Record<StadiumTier, number> = {
  sandlot: 0,
  highSchool: 25_000,
  college: 50_000,
  minorLeagues: 90_000,
  majorLeagues: 140_000,
  spaceLeagues: 185_000,
};

export const PLOT_PRICES: Record<Plot, number> = {
  westNorth: 20_000,
  westSouth: 20_000,
  eastNorth: 30_000,
  eastSouth: 30_000,
  farEastNorth: 40_000,
  farEastSouth: 40_000,
  centerWest: 25_000,
  centerEast: 25_000,
  cornerWest: 45_000,
  cornerEast: 45_000,
  deepCenterWest: 50_000,
  deepCenterEast: 50_000,
  deepCornerWest: 55_000,
  deepCornerEast: 55_000,
};

export const FACILITY_PRICES: Record<Facility, number> = {
  lights: 15_000,
  dugouts: 10_000,
  weightRoom: 18_000,
  battingCages: 12_000,
  executiveOffices: 15_000,
  autoLights: 6_000,
  bullpen: 14_000,
};

/** What a recruit of each level costs, from level 1; a recruit takes the place of the player at their position. */
export const RECRUIT_PRICES: readonly number[] = [400, 1_000, 2_000, 3_500, 5_500, 8_000, 11_000, 15_000, 20_000, 27_000];

/** What training a player from each level to the next costs, from level 1 to 2. */
export const TRAINING_PRICES: readonly number[] = [300, 600, 1_000, 1_500, 2_200, 3_000, 4_000, 5_200, 6_500];

export function recruitPrice(level: number): number {
  return RECRUIT_PRICES[Math.min(MAX_LEVEL, Math.max(1, level)) - 1] ?? 0;
}

/** The price of training a player up from this level, or null at the top level. */
export function trainingPrice(level: number): number | null {
  return TRAINING_PRICES[level - 1] ?? null;
}

/** Paid for every season game your team wins at each tier, playoff included, about a scouted game's pay at the tier's middle bot level. */
export const SEASON_WIN_PRIZES: Record<StadiumTier, number> = {
  sandlot: 40_000,
  highSchool: 60_000,
  college: 90_000,
  minorLeagues: 145_000,
  majorLeagues: 250_000,
  spaceLeagues: 400_000,
};

/** Paid for winning a tier's championship, the playoff game, on top of its win prize. */
export const CHAMPIONSHIP_PRIZES: Record<StadiumTier, number> = {
  sandlot: 80_000,
  highSchool: 120_000,
  college: 180_000,
  minorLeagues: 300_000,
  majorLeagues: 500_000,
  spaceLeagues: 1_000_000,
};

/** A season game simulated, missed or left before the end pays this share of its prizes. */
export const SIMULATED_PRIZE_SHARE = 0.2;

export function seasonPrize(prize: number, played: boolean): number {
  return played ? prize : Math.round(prize * SIMULATED_PRIZE_SHARE);
}

/** What a scout offers for one game at each player level, from level 1, at steady form; paid only once the game is played to the end. */
export const SCOUT_PAY: readonly number[] = [30_000, 50_000, 75_000, 105_000, 145_000, 195_000, 255_000, 325_000, 400_000, 500_000];

/** When a scout walks up during practice, and how their offer is made up. */
export const SCOUTING = {
  /** Chance a good rep brings a scout, for a level 1 and a level 10 player, at steady form. */
  chance: [0.06, 0.1],
  /** A rep scoring at least this, from 0 to 1, is a good one. */
  goodRep: 0.6,
  /** A training set counts as this many reps. */
  setWeight: 2,
  /** Each rep moves form this share of the way to its score; form starts at 0.5. */
  formWeight: 0.15,
  /** Pay and chance multipliers at the coldest (0) and hottest (1) form. */
  formPay: [0.75, 1.25],
  formChance: [0.5, 1.5],
  /** The offer lands this share either side of its figure, rounded to SCOUT_ROUNDING. */
  spread: 0.1,
  /** Game hours after an offer, taken or not, before another scout can come. */
  cooldownHours: 3,
} as const;
export const SCOUT_ROUNDING = 500;

/** A player's level for scouts, 1 to 10, from the average of their stats: 1 at the starting 20, 10 at 100. */
export function scoutLevel(stats: Readonly<Record<string, number>>): number {
  const values = Object.values(stats);
  const average = values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
  return Math.min(MAX_LEVEL, Math.max(1, 1 + ((average - 20) * (MAX_LEVEL - 1)) / 80));
}

/** A scout's figure before the spread: the level's pay, between levels on a line, times the form multiplier. */
export function scoutPay(level: number, form: number): number {
  const at = Math.min(SCOUT_PAY.length - 1, Math.max(0, level - 1));
  const low = SCOUT_PAY[Math.floor(at)] ?? 0;
  const high = SCOUT_PAY[Math.ceil(at)] ?? low;
  const [cold, hot] = SCOUTING.formPay;
  return (low + (high - low) * (at - Math.floor(at))) * (cold + (hot - cold) * Math.min(1, Math.max(0, form)));
}
