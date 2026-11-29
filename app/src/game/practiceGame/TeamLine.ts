/** One team's row on the practice game's scoreboard. */
export interface TeamLine {
  name: string;
  /** Runs by inning; null for an inning not yet batted. */
  innings: (number | null)[];
  runs: number;
  hits: number;
  batting: boolean;
}
