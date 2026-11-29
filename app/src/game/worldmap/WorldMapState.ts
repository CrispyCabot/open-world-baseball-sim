import type { Destination } from '../navigation/Destination.js';
import type { RouteProgress } from '../navigation/RouteProgress.js';
import type { Rect } from '../vehicles/Rect.js';
import type { PointOfInterest } from './PointOfInterest.js';

/** Everything that moves or changes on the full-screen map, read from the game as the map opens. */
export interface WorldMapState {
  player: { x: number; z: number; heading: number };
  /** The body of the vehicle being driven, cab and trailer, or null on foot. */
  vehicle: readonly Rect[] | null;
  points: readonly PointOfInterest[];
  destination: Destination | null;
  route: RouteProgress | null;
  /** Metres still to go along the route. */
  remaining: number;
}
