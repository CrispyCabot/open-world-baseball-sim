import * as THREE from 'three';
import { CENTRE_FIELD, SHORTSTOP } from '../field.js';
import { FIRST_BASEMAN, basePoint } from './diamond.js';
import type { FieldPosition } from './FieldPosition.js';

/** Where each position sets up before the pitch, in field space. */
export const SPOTS: Record<FieldPosition, THREE.Vector3> = {
  firstBase: FIRST_BASEMAN,
  secondBase: new THREE.Vector3(-SHORTSTOP.x, 0, SHORTSTOP.z),
  shortstop: SHORTSTOP,
  thirdBase: new THREE.Vector3(17.5, 0, 23.5),
  catcher: new THREE.Vector3(0, 0, -1.05),
  centreField: CENTRE_FIELD,
};

/** Where a fielder covering base n stands: on the bag's infield side, the catcher just up the third base line. */
export function coverSpot(base: number): THREE.Vector3 {
  switch (base % 4) {
    case 1:
      return FIRST_BASEMAN.clone();
    case 2:
      return basePoint(2).add(new THREE.Vector3(0, 0, -0.5));
    case 3:
      return basePoint(3).add(new THREE.Vector3(-0.95, 0, 0.45));
    default:
      return new THREE.Vector3(0.4, 0, 0.4);
  }
}

/**
 * The base a position covers once the ball is hit, or null for none: the corners and the catcher always take
 * theirs; the second baseman takes second on balls to the left side (+X) and the shortstop on balls to the right.
 */
export function coverFor(position: FieldPosition, side: number): number | null {
  switch (position) {
    case 'firstBase':
      return 1;
    case 'thirdBase':
      return 3;
    case 'catcher':
      return 4;
    case 'secondBase':
      return side > 0 ? 2 : null;
    case 'shortstop':
      return side > 0 ? null : 2;
    default:
      return null;
  }
}
