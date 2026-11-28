/** One runner in a play, from the batter (base 0) to a runner on third (base 3). */
export interface RunnerState {
  /** Metres a second round the bases, from the runner's Speed stat. */
  speed: number;
  /** The base they started the play on, which also names them. */
  base: number;
  /** Metres run round the bases from home. */
  along: number;
  /** Where they are running to, in the same metres; set by their controller. */
  goal: number;
  /** Play clock from which they may run. */
  startAt: number;
  /** True while they have to reach the next base because the runners behind them need theirs. */
  forced: boolean;
  /** True after a catch on the fly until they are back on the base they started on. */
  mustReturn: boolean;
  out: boolean;
  scored: boolean;
  /** The highest base they have touched. */
  touched: number;
}
