import type * as THREE from 'three';

/** One fielder of the defence pitching practice imagines, where they stand and how much ground they cover. */
export interface Glove {
  name: string;
  at: THREE.Vector3;
  /** Metres a second once moving, and seconds before they move. */
  speed: number;
  react: number;
  outfield: boolean;
}
