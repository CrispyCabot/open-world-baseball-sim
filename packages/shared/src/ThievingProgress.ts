/** Where a Thieving XP total stands: its level, the XP that level started at and the next one starts at, and the share of the way there. */
export interface ThievingProgress {
  level: number;
  xp: number;
  start: number;
  /** Null at the top level. */
  next: number | null;
  share: number;
}
