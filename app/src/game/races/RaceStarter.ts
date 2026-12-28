import type { PavementSpot } from '../buildings/PavementSpot.js';

/** Someone on the pavement who starts a street race with anyone who walks up. */
export interface RaceStarter {
  name: string;
  spot: PavementSpot;
}
