import type * as THREE from 'three';

/** Where a bat stands in a rack, in field space: the knob's spot, and the heading its lean faces away from. */
export interface BatRack {
  at: THREE.Vector3;
  heading: number;
}
