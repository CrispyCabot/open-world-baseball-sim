import type * as THREE from 'three';
import type { RoadGraph } from '../navigation/RoadGraph.js';
import type { Vehicle } from '../vehicles/Vehicle.js';

/** What the police read from the world each frame. */
export interface PoliceWorld {
  /** Solid boxes near a point, for officers on foot. */
  colliders(x: number, z: number, reach: number): THREE.Box3[];
  /** True when nothing tall blocks the view between two points. */
  clear(ax: number, az: number, bx: number, bz: number): boolean;
  /** Metres an officer can see across right now, shorter at night. */
  sight: number;
  night: boolean;
  graph: RoadGraph;
  /** Every other vehicle on the road, for passing. */
  traffic: readonly Vehicle[];
}
