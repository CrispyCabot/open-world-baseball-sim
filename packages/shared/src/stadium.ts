export const STADIUM_TIERS = ['sandlot', 'highSchool', 'college', 'minorLeagues', 'majorLeagues', 'spaceLeagues'] as const;
export type StadiumTier = (typeof STADIUM_TIERS)[number];

export const PLOTS = ['westNorth', 'westSouth', 'eastNorth', 'eastSouth', 'farEastNorth', 'farEastSouth'] as const;
export type Plot = (typeof PLOTS)[number];

export const FACILITIES = ['lights', 'dugouts', 'weightRoom', 'battingCages', 'executiveOffices'] as const;
export type Facility = (typeof FACILITIES)[number];

export const TIER_NAMES: Record<StadiumTier, string> = {
  sandlot: 'Sandlot',
  highSchool: 'High School',
  college: 'College',
  minorLeagues: 'Minor Leagues',
  majorLeagues: 'Major Leagues',
  spaceLeagues: 'Space Leagues',
};

export const PLOT_NAMES: Record<Plot, string> = {
  westNorth: 'West plot, north block',
  westSouth: 'West plot, south block',
  eastNorth: 'East plot, north block',
  eastSouth: 'East plot, south block',
  farEastNorth: 'Far east plot, north block',
  farEastSouth: 'Far east plot, south block',
};

export const FACILITY_NAMES: Record<Facility, string> = {
  lights: 'Lights',
  dugouts: 'Dugouts',
  weightRoom: 'Weight room',
  battingCages: 'Batting cages',
  executiveOffices: 'Executive offices',
};

/** The plots a tier needs owned before it can be bought; each tier also needs every tier below it. */
export const TIER_PLOTS: Record<StadiumTier, readonly Plot[]> = {
  sandlot: [],
  highSchool: [],
  college: [],
  minorLeagues: ['westNorth', 'westSouth'],
  majorLeagues: ['eastNorth', 'eastSouth'],
  spaceLeagues: ['farEastNorth', 'farEastSouth'],
};

export const FACILITY_MIN_TIER: Record<Facility, StadiumTier> = {
  lights: 'sandlot',
  dugouts: 'sandlot',
  weightRoom: 'sandlot',
  battingCages: 'sandlot',
  executiveOffices: 'minorLeagues',
};

export function tierIndex(tier: StadiumTier): number {
  return STADIUM_TIERS.indexOf(tier);
}

/** The tier a plot is needed for. */
export function plotTier(plot: Plot): StadiumTier {
  return STADIUM_TIERS.find((tier) => TIER_PLOTS[tier].includes(plot)) ?? 'sandlot';
}
