export type OutcomeKind = 'out' | 'foul' | 'single' | 'double' | 'triple' | 'homeRun';

/** How a batted ball played out against the defence pitching practice imagines behind the pitcher. */
export interface BattedOutcome {
  kind: OutcomeKind;
  /** What the call says, such as "Fly out to center field". */
  call: string;
  /** Seconds after contact when the play is decided and the call shows. */
  at: number;
}
