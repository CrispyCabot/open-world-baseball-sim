import type { Facility, Plot, StadiumTier } from './stadium.js';

export const STARTING_MONEY = 5_000_000;

/** One block of practice time, bought at the board and usable by every drill. */
export const PRACTICE_PRICE = 50;
export const PRACTICE_MINUTES = 10;

export const DRILLS = ['batting', 'groundBalls', 'flyBalls', 'pitching'] as const;
export type Drill = (typeof DRILLS)[number];

export const BALLPARK_PRICE = 250_000;

export const PROPERTIES = ['ballpark'] as const;
export type Property = (typeof PROPERTIES)[number];

export const PROPERTY_PRICES: Record<Property, number> = { ballpark: BALLPARK_PRICE };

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
};

export const FACILITY_PRICES: Record<Facility, number> = {
  lights: 15_000,
  dugouts: 10_000,
  weightRoom: 18_000,
  battingCages: 12_000,
  executiveOffices: 15_000,
};
