import type * as THREE from 'three';
import type { AvatarBone } from './AvatarBone.js';
import type { AvatarRegion } from './AvatarRegion.js';

/** One piece of the figure, built in its bone's own space and painted one colour. */
export interface BodyPart {
  bone: AvatarBone;
  region: AvatarRegion;
  geometry: THREE.BufferGeometry;
  /** Vertices painted another region instead, such as a shoe's sole. */
  overrides?: { region: AvatarRegion; vertices: ReadonlySet<number> };
}
