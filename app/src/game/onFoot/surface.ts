import { HOME, MOUND, INFIELD_SCALE } from '../ballpark/field.js';
import { BLOCK_SIZE, CITY_HALF, CURB_HEIGHT, PARK_BLOCK, blockCenter, inBallparkLot } from '../layout.js';

export type Surface = 'pavement' | 'grass' | 'dirt' | 'floor';

const PARK_X = blockCenter(PARK_BLOCK.i);
const PARK_Z = blockCenter(PARK_BLOCK.j);
const PARK_HALF = BLOCK_SIZE / 2 - 2;
const PATH_HALF = 1.5;
const RING = [6, 8.5] as const;
const FOUNTAIN = 4.4;
const LOT_SIDEWALK = 2.5;
const INFIELD_ARC = 29;
const RAISED = CURB_HEIGHT + 0.5;

/** What the ground underfoot is made of, for footsteps: worked out from the city's layout, so it costs a few comparisons. */
export function surfaceAt(x: number, z: number, y: number, indoors: boolean): Surface {
  if (indoors) return 'floor';
  if (y > RAISED) return 'pavement';
  if (Math.abs(x) > CITY_HALF || Math.abs(z) > CITY_HALF) return 'grass';
  const px = x - PARK_X;
  const pz = z - PARK_Z;
  if (Math.abs(px) < PARK_HALF && Math.abs(pz) < PARK_HALF) {
    const out = Math.hypot(px, pz);
    if (out < FOUNTAIN) return 'pavement';
    return Math.abs(px) < PATH_HALF || Math.abs(pz) < PATH_HALF || (out > RING[0] && out < RING[1]) ? 'dirt' : 'grass';
  }
  if (inBallparkLot(x, z)) return ballparkSurface(x, z);
  return 'pavement';
}

/** The lot is grass inside its sidewalk, with the dirt of the infield in fair territory round the mound. */
function ballparkSurface(x: number, z: number): Surface {
  const fx = x - HOME.x;
  const fz = z - HOME.z;
  const mound = Math.hypot(fx, fz - MOUND);
  if (Math.abs(fx) <= fz + 1 && mound < INFIELD_ARC * INFIELD_SCALE) return 'dirt';
  return inBallparkLot(x - LOT_SIDEWALK, z - LOT_SIDEWALK) && inBallparkLot(x + LOT_SIDEWALK, z + LOT_SIDEWALK) ? 'grass' : 'pavement';
}
