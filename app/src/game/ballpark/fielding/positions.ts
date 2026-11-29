import * as THREE from 'three';
import { CENTRE_FIELD, INFIELD_SCALE, SHORTSTOP } from '../field.js';
import { basePoint, firstBaseman } from './diamond.js';
import type { FieldPosition } from './FieldPosition.js';

/** The third baseman's spot on a regulation infield; it scales with the infield in use. */
const REGULATION_THIRD_BASE = new THREE.Vector3(17.5, 0, 23.5);
const CATCHER = new THREE.Vector3(0, 0, -1.05);

/** Where a position sets up before the pitch on the infield in use, in field space. */
export function spotFor(position: FieldPosition, into = new THREE.Vector3()): THREE.Vector3 {
  switch (position) {
    case 'firstBase':
      return firstBaseman(into);
    case 'secondBase':
      return into.set(-SHORTSTOP.x, 0, SHORTSTOP.z);
    case 'shortstop':
      return into.copy(SHORTSTOP);
    case 'thirdBase':
      return into.copy(REGULATION_THIRD_BASE).multiplyScalar(INFIELD_SCALE);
    case 'catcher':
      return into.copy(CATCHER);
    case 'centreField':
      return into.copy(CENTRE_FIELD);
  }
}

/** Where a fielder covering base n stands: on the bag's infield side, the catcher just up the third base line. */
export function coverSpot(base: number): THREE.Vector3 {
  switch (base % 4) {
    case 1:
      return firstBaseman();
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
