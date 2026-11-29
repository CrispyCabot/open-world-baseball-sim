import type * as THREE from 'three';

/** One building the city put up, as it stands before anything is made enterable. */
export interface CityBuilding {
  /** Stable across loads: the block and the building's place in that block's build order. */
  id: string;
  block: { i: number; j: number };
  x: number;
  z: number;
  /** Size along x and z. */
  w: number;
  d: number;
  /** Above the curb, not counting any setback tier on top. */
  height: number;
  /** The street face the door is on, and the door's center at the foot of that face. */
  door: { side: 'north' | 'south' | 'west' | 'east'; x: number; z: number };
  facade: THREE.Material;
  collider: THREE.Box3;
}
