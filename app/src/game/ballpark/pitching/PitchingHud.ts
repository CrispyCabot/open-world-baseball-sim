/** The scoreboard and pitch picker the page shows during pitching practice. */
export interface PitchingHud {
  /** The picker, by number key, with the pitch about to be thrown marked. */
  pitches: { key: number; label: string; short: string; selected: boolean }[];
  /** True while the player stands on the mound, so touch shows the picker and the Pitch button. */
  onMound: boolean;
  balls: number;
  strikes: number;
  outs: number;
  inning: number;
  batters: number;
  strikeouts: number;
  walks: number;
  hits: number;
  homeRuns: number;
  pitchCount: number;
}
