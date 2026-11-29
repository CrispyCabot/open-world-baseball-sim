import type * as THREE from 'three';

/** A drive along the streets: in from off the map, a stop at the waypoint index given, then back off the map. */
export interface Tour {
  path: THREE.Vector2[];
  stop: number;
}
