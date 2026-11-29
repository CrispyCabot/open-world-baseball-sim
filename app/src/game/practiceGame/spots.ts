import * as THREE from 'three';
import { CENTRE_FIELD, INFIELD_SCALE, MOUND } from '../ballpark/field.js';
import { spotFor } from '../ballpark/fielding/positions.js';
import type { GamePosition } from './GamePosition.js';

/** The corner outfielders play this far off straight away centre, as pitching practice's imagined defence does. */
const CORNER_ANGLE = 0.52;
const OUTFIELD_DEPTH = 0.92;
const MOUND_TOP = 3.4;
const MOUND_FOOT = 3.9;
const MOUND_HEIGHT = 0.25;

/** Where a position sets up before the pitch on the field in use, in field space: the pitcher on the rubber, the corner outfielders either side of centre. */
export function gameSpot(position: GamePosition, into = new THREE.Vector3()): THREE.Vector3 {
  switch (position) {
    case 'pitcher':
      return into.set(0, 0, MOUND);
    case 'leftField':
    case 'rightField': {
      const side = position === 'leftField' ? 1 : -1;
      const depth = CENTRE_FIELD.z * OUTFIELD_DEPTH;
      return into.set(side * Math.sin(CORNER_ANGLE) * depth, 0, Math.cos(CORNER_ANGLE) * depth);
    }
    default:
      return spotFor(position, into);
  }
}

/** How far the mound raises a figure standing at (x, z), so the pitcher stands on it rather than in it. */
export function moundLift(x: number, z: number): number {
  const distance = Math.hypot(x, z - MOUND);
  const top = MOUND_TOP * INFIELD_SCALE;
  const foot = MOUND_FOOT * INFIELD_SCALE;
  if (distance <= top) return MOUND_HEIGHT;
  return distance >= foot ? 0 : MOUND_HEIGHT * (1 - (distance - top) / (foot - top));
}
