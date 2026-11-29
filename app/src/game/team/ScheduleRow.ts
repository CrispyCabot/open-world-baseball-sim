/** One game of the season on the Team screen. */
export interface ScheduleRow {
  /** Its place in the schedule from 1, or 0 for the playoff. */
  number: number;
  away: string;
  home: string;
  /** The score once played, as "3 to 2", else null. */
  score: string | null;
  /** True when your team plays in it. */
  mine: boolean;
  /** Your team's result in it once played: W, L or T. */
  verdict: 'W' | 'L' | 'T' | null;
  /** True for the game you play next. */
  next: boolean;
}
