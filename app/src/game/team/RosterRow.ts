import type { RosterPosition, TeamRatings } from '@owbs/shared';

/** One player on the Team screen, with what training them and recruiting at their position would cost. */
export interface RosterRow {
  position: RosterPosition;
  positionName: string;
  short: string;
  name: string;
  level: number;
  ratings: TeamRatings;
  /** The price to train them a level, or null at the top level. */
  trainPrice: number | null;
  canTrain: boolean;
}
