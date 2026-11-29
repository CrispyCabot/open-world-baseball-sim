import type { ConcessionSign } from '@owbs/shared';

/** A concession stand in the current park, in field space: its saved spot id, its sign and its counter's heading. */
export interface StandSpot {
  spot: string;
  sign: ConcessionSign;
  x: number;
  y: number;
  z: number;
  turn: number;
}
