/** One team's line in a season's standings. */
export interface StandingRow {
  team: number;
  name: string;
  wins: number;
  losses: number;
  ties: number;
  runsFor: number;
  runsAgainst: number;
}
