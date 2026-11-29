export const STADIUM_TIERS = ['sandlot', 'highSchool', 'college', 'minorLeagues', 'majorLeagues', 'spaceLeagues'] as const;
export type StadiumTier = (typeof STADIUM_TIERS)[number];

/** New plots go on the end; saves name plots by these ids. */
export const PLOTS = ['westNorth', 'westSouth', 'eastNorth', 'eastSouth', 'farEastNorth', 'farEastSouth', 'centerWest', 'centerEast', 'cornerWest', 'cornerEast', 'deepCenterWest', 'deepCenterEast', 'deepCornerWest', 'deepCornerEast'] as const;
export type Plot = (typeof PLOTS)[number];

export const FACILITIES = ['lights', 'dugouts', 'weightRoom', 'battingCages', 'executiveOffices', 'autoLights', 'bullpen'] as const;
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
  centerWest: 'Center field plot, west block',
  centerEast: 'Center field plot, east block',
  cornerWest: 'Outfield corner plot, west block',
  cornerEast: 'Outfield corner plot, east block',
  deepCenterWest: 'Deep center plot, west block',
  deepCenterEast: 'Deep center plot, east block',
  deepCornerWest: 'Deep corner plot, west block',
  deepCornerEast: 'Deep corner plot, east block',
};

export const FACILITY_NAMES: Record<Facility, string> = {
  lights: 'Lights',
  dugouts: 'Dugouts',
  weightRoom: 'Weight room',
  battingCages: 'Batting cages',
  executiveOffices: 'Executive offices',
  autoLights: 'Auto lights',
  bullpen: 'Bullpen',
};

/** The plots a tier needs owned before it can be bought; each tier also needs every tier below it. */
export const TIER_PLOTS: Record<StadiumTier, readonly Plot[]> = {
  sandlot: [],
  highSchool: [],
  college: [],
  minorLeagues: ['centerWest', 'centerEast'],
  majorLeagues: ['westNorth', 'westSouth', 'eastNorth', 'eastSouth'],
  spaceLeagues: ['farEastNorth', 'farEastSouth', 'cornerWest', 'cornerEast', 'deepCenterWest', 'deepCenterEast', 'deepCornerWest', 'deepCornerEast'],
};

export const FACILITY_MIN_TIER: Record<Facility, StadiumTier> = {
  lights: 'sandlot',
  dugouts: 'sandlot',
  weightRoom: 'sandlot',
  battingCages: 'sandlot',
  executiveOffices: 'minorLeagues',
  autoLights: 'sandlot',
  bullpen: 'highSchool',
};

/** A facility that only works with another one already built. */
export const FACILITY_NEEDS: Partial<Record<Facility, Facility>> = { autoLights: 'lights' };

export function tierIndex(tier: StadiumTier): number {
  return STADIUM_TIERS.indexOf(tier);
}

/** The tier a plot is needed for. */
export function plotTier(plot: Plot): StadiumTier {
  return STADIUM_TIERS.find((tier) => TIER_PLOTS[tier].includes(plot)) ?? 'sandlot';
}

/**
 * The plot layout saves are written in. Layout 1 had Minor Leagues on the west plots and Major Leagues on the east ones;
 * layout 2 had Space Leagues on the far east plots alone; layout 3 left out the deep corner plots that Space Leagues paves.
 */
export const STADIUM_LAYOUT = 4;
