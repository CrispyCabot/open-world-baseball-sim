import type { RoadNode } from './RoadNode.js';

/** A stop in the right-hand lane in front of a door, on the street between two intersections, travelling from one to the other. */
export interface CurbStop {
  from: RoadNode;
  to: RoadNode;
  x: number;
  z: number;
  heading: number;
}
