/** How a ball in play ended, for the score: read from the finished PlayState. */
export interface PlayOutcome {
  /** A foul ball nobody caught: only a strike, if the count allows. */
  foul: boolean;
  outs: number;
  /** Runs that count; none when the third out was a force. */
  runs: number;
  /** By the base each runner started on (0 the batter): where they ended up, 1 to 3, 4 scored, or 0 out. */
  ends: number[];
  /** True when the batter reached safely on a ball nobody caught and no runner was forced out, so it scores as a hit. */
  hit: boolean;
  call: string;
  /** The banner: OUT, SAFE, HOME RUN or FOUL. */
  ruling: string;
}
