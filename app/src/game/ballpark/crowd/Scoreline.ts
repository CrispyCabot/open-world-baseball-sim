/** What the crowd last heard of the game on the scoreboard: runs and hits are away first, then home. */
export interface Scoreline {
  inning: number;
  top: boolean;
  runs: [number, number];
  hits: [number, number];
  final: boolean;
}
