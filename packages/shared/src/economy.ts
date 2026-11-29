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
  centreWest: 25_000,
  centreEast: 25_000,
  cornerWest: 45_000,
  cornerEast: 45_000,
  deepCentreWest: 50_000,
  deepCentreEast: 50_000,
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

/** Paid for every season game your team wins at each tier, playoff included. */
export const SEASON_WIN_PRIZES: Record<StadiumTier, number> = {
  sandlot: 500,
  highSchool: 1_000,
  college: 2_000,
  minorLeagues: 4_000,
  majorLeagues: 7_000,
  spaceLeagues: 12_000,
};

/** Paid for winning a tier's championship, the playoff game. */
export const CHAMPIONSHIP_PRIZES: Record<StadiumTier, number> = {
  sandlot: 5_000,
  highSchool: 10_000,
  college: 20_000,
  minorLeagues: 35_000,
  majorLeagues: 60_000,
  spaceLeagues: 100_000,
};
