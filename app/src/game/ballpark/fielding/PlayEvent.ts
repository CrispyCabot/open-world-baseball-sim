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
  /** A catch of a thrown ball rather than the batted one. */
  thrown?: boolean;
  /** Seconds the runner was still short of the bag when forced out. */
  margin?: number;
}
