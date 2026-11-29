import type { GroundPoint } from './GroundPoint.js';

/** The part of a route still ahead of the player, with the indices into `ahead` where its road part starts and ends. */
export interface RouteProgress {
  ahead: GroundPoint[];
  roadFrom: number;
  roadTo: number;
  /** Metres of the route already behind the player. */
  done: number;
}
