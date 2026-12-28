/** What the top bar shows during a street race. */
export interface RaceStatus {
  /** The player's place right now, 1 for the lead, or the place they finished in. */
  place: number;
  racers: number;
  /** Checkpoints passed and the total, the finish included. */
  checkpoint: number;
  checkpoints: number;
  /** Whole seconds left before the start, 0 on the green, null once the race is under way. */
  countdown: number | null;
  /** Seconds since the green. */
  seconds: number;
  finished: boolean;
}
