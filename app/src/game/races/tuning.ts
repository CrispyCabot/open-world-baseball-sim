/** The numbers that shape a street race; prizes and the field size are shared in `races.ts`. */
export const RACE = {
  /** Metres from a checkpoint's middle that count as through it. */
  checkpointRadius: 12,
  /** Seconds of the 3, 2, 1 before the lights go green. */
  countdown: 3,
  /** Seconds the result shows before everyone goes back to where the race started. */
  afterFinish: 4,
  /** Roads (between two crossings) in a track, chosen at random in this range. */
  minRoads: 12,
  maxRoads: 20,
  /** The chance the track turns at a crossing where it could go straight on. */
  turnChance: 0.45,
  /** A checkpoint at least every this many crossings, as well as at every turn. */
  checkpointGap: 2,
  /** Metres along the first road to the front row of the grid, between the rows, and either side of the middle. */
  gridFront: 22,
  gridRow: 8,
  gridSide: 2.6,
  /** On foot within this many metres of a race starter to talk to them. */
  talkReach: 2.4,
  /** Each rival's pace, slowest first: the share of full throttle it accelerates with and of its corner speeds, so the field spreads out. */
  rivalPace: [0.84, 0.92, 1],
  /** Metres either side of the road's middle each rival holds on the straights, so they do not drive in a line. */
  rivalLines: [-2, 2, 0],
} as const;
