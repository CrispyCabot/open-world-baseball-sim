import * as THREE from 'three';
import type { BullpenSpot } from '../ballpark/management/BullpenSpot.js';
import { CONTACT_Z } from '../ballpark/field.js';
import { ZONE } from '../ballpark/zone.js';
import type { TrainingSpot } from './TrainingSpot.js';

/** The bullpen is regulation whatever the tier's infield: 60.5 ft from the plate to the rubber, on a raised mound. */
export const BULLPEN_RUBBER = 18.44;
export const BULLPEN_MOUND_HEIGHT = 0.25;
/** In the plate's own frame (the plate at the origin, the rubber up +Z): where the pitch leaves the hand, and where the catcher gloves it. */
export const BULLPEN_RELEASE = new THREE.Vector3(0.35, BULLPEN_MOUND_HEIGHT + 1.75, BULLPEN_RUBBER - 0.9);
export const BULLPEN_CATCH_Z = -0.75;
export const BULLPEN_CATCHER = new THREE.Vector3(0, 0, -1.05);
/** Half the lane's width between its walls, and its ends: the backstop behind the plate and the open end past the mound. */
export const BULLPEN_HALF = 1.8;
export const BULLPEN_BACK = -1.8;
export const BULLPEN_END = 21.2;

/** A point from the plate's own frame into field space. */
export function fromPlate(plate: THREE.Vector3, turn: number, local: THREE.Vector3, into = new THREE.Vector3()): THREE.Vector3 {
  return into.copy(local).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn).add(plate);
}

/** The plate's turn from the mound's training spot, which faces the plate. */
export function plateTurn(spot: TrainingSpot): number {
  return spot.heading - Math.PI;
}

/** The mound's training spot: on the rubber facing the plate, starting from just behind the mound, seen from behind it. */
export function bullpenSpot({ x, z, turn }: BullpenSpot): TrainingSpot {
  const plate = new THREE.Vector3(x, 0, z);
  const at = (lx: number, ly: number, lz: number) => fromPlate(plate, turn, new THREE.Vector3(lx, ly, lz));
  return {
    station: 'mound',
    position: at(0, BULLPEN_MOUND_HEIGHT, BULLPEN_RUBBER),
    heading: turn + Math.PI,
    exit: at(0, 0, BULLPEN_END - 0.4),
    view: { from: at(-0.75, 3.3, BULLPEN_RUBBER + 6.5), at: at(0, (ZONE.bottom + ZONE.top) / 2, CONTACT_Z), fov: 16 },
    prop: at(BULLPEN_RELEASE.x, BULLPEN_RELEASE.y, BULLPEN_RELEASE.z),
    target: plate,
  };
}
