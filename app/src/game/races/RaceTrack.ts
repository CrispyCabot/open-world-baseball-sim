import type { GroundPoint } from '../navigation/GroundPoint.js';
import type { RacePose } from './RacePose.js';

/** One street race's course through the city's roads. */
export interface RaceTrack {
  /** The crossings the course runs through, from the one behind the grid to the finish, then one more straight on past it. */
  path: GroundPoint[];
  /** The checkpoints in order; the last is the finish line. */
  checkpoints: GroundPoint[];
  /** Where each car starts, the player's first. */
  grid: RacePose[];
  /** Metres from the grid to the finish along the course. */
  length: number;
}
