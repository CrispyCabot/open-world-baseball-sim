/** Every garage measurement, in its frame: s along the street face (-17 to 17), v into the block (0 to 34). */
export const GARAGE_SIZE = 34;
export const HALF = GARAGE_SIZE / 2;
export const LEVEL = 3;
export const SLAB = 0.3;
export const PARAPET = 1;
export const WALL = 0.3;
export const PILLAR = 0.5;
/** The two-way ramp lane up the right-hand side, stacked one ramp per level. */
export const RAMP = { s0: 10.4, s1: 16.7, v0: 7.6, v1: 26.4 } as const;
export const RAMP_LANE = (RAMP.s0 + RAMP.s1) / 2;
/** The jump on the roof, at the front-left corner, its lip facing out over the corner of the block. */
export const KICKER = { s: -15.3, v: 2.7, length: 6, width: 4.4, rise: 1.4 } as const;
/** Gaps in the roof's front and left parapets, where the jump goes off. */
export const ROOF_GAP = { front: -12.8, left: 5 } as const;
export const AISLES = { front: [0.3, RAMP.v0], back: [RAMP.v1, GARAGE_SIZE - 0.3], left: [-11.5, -4.8] } as const;
export const CORE = { s0: 1.4, s1: 9.4, v0: 13.4, v1: 20.6 } as const;
export const BAY_DEPTH = 5.2;
export const BAY_WIDTH = (RAMP.v1 - RAMP.v0) / 6;
export const ISLAND_BAY = 2.9;
/** At most this many cars stand in one garage, on the levels under the roof. */
export const MAX_GARAGE_CARS = 8;
/** How many garages a city has, and how many parking decks each stands, roof not counted. */
export const GARAGE_COUNT = [2, 4] as const;
export const GARAGE_DECKS = [3, 5] as const;
