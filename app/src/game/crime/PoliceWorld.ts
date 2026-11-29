import type * as THREE from 'three';
import type { GarageStep } from '../garages/GarageStep.js';
import type { RoadGraph } from '../navigation/RoadGraph.js';
import type { Vehicle } from '../vehicles/Vehicle.js';

/** What the police read from the world each frame. */
export interface PoliceWorld {
  /** Solid boxes near a point, for officers on foot. */
  colliders(x: number, z: number, reach: number): THREE.Box3[];
  /** The ramp under a point no higher than limit, or -Infinity, for officers on foot. */
  surface(x: number, z: number, limit: number): number;
  /** Where to head next to reach someone on another level of a parking garage, or null when no garage is in the way. */
  garageStep(x: number, y: number, z: number, toX: number, toY: number, toZ: number): GarageStep | null;
  /** True when nothing tall blocks the view between two points. */
  clear(ax: number, az: number, bx: number, bz: number): boolean;
  /** Metres an officer can see across right now, shorter at night. */
  sight: number;
  night: boolean;
  graph: RoadGraph;
  /** Every other vehicle on the road, for passing. */
  traffic: readonly Vehicle[];
}
