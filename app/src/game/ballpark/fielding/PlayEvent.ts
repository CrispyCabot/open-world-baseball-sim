/** Something the umpire or a fielder did during a play, for the call and the bots to read. */
export interface PlayEvent {
  kind: 'catch' | 'throw' | 'out' | 'safe' | 'score';
  at: number;
  fielder?: string;
  /** The runner, by the base they started on. */
  runner?: number;
  /** The base reached or forced at. */
  base?: number;
  /** A catch made before the ball touched the ground. */
  fly?: boolean;
  diving?: boolean;
  jumping?: boolean;
  /** A catch of a thrown ball rather than the batted one. */
  thrown?: boolean;
  /** An out made by tagging the runner off the bag, or by beating them back to it after a catch. */
  tag?: boolean;
  doubledOff?: boolean;
  /** Out for running more than a lane's width off the baseline to get away from a tag. */
  lane?: boolean;
  /** Out for running past the runner ahead. */
  passed?: boolean;
  /** Seconds the runner was still short of the bag when put out. */
  margin?: number;
}
