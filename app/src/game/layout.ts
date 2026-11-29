export const BLOCK_SIZE = 40;
export const ROAD_WIDTH = 14;
export const CURB_HEIGHT = 0.2;
export const LANE_OFFSET = 2.25;
export const PARKING_OFFSET = 5.6;
/** The first grid of 5x5 blocks, indexed 0 to 4; every block, plot and save is placed by these indices. */
export const CORE_BLOCKS = 5;
/** Rings of blocks round the core, indexed below 0 and from CORE_BLOCKS up, so the core keeps its world positions. */
export const OUTER_RINGS = 2;
export const FIRST_BLOCK = -OUTER_RINGS;
export const LAST_BLOCK = CORE_BLOCKS - 1 + OUTER_RINGS;
export const BLOCK_INDICES: readonly number[] = Array.from({ length: LAST_BLOCK - FIRST_BLOCK + 1 }, (_, n) => FIRST_BLOCK + n);
/** Road k runs along the west (or north) side of block k, so there is one more road than blocks. */
export const ROAD_INDICES: readonly number[] = [...BLOCK_INDICES, LAST_BLOCK + 1];
const PITCH = BLOCK_SIZE + ROAD_WIDTH;
const CORE_HALF = (CORE_BLOCKS * BLOCK_SIZE + (CORE_BLOCKS + 1) * ROAD_WIDTH) / 2;
export const CITY_HALF = CORE_HALF + OUTER_RINGS * PITCH;
export const PARK_BLOCK = { i: 2, j: 2 };
export const PLAZA_BLOCK = { i: 3, j: 2 };
/** Core blocks built as a few big lots instead of the usual grid: the car dealership's block and the mechanic's. */
export const BIG_LOTS: readonly { i: number; j: number; widths: number; depths: number }[] = [
  { i: 4, j: 0, widths: 1, depths: 1 },
  { i: 3, j: 0, widths: 1, depths: 2 },
];
export const DEALERSHIP_BLOCK = { i: 4, j: 0 };
export const MECHANIC_BLOCK = { i: 3, j: 0 };

export function roadCenter(k: number): number {
  return -CORE_HALF + ROAD_WIDTH / 2 + k * PITCH;
}

export function blockCenter(i: number): number {
  return -CORE_HALF + ROAD_WIDTH + BLOCK_SIZE / 2 + i * PITCH;
}

export function isCoreBlock(i: number, j: number): boolean {
  return i >= 0 && i < CORE_BLOCKS && j >= 0 && j < CORE_BLOCKS;
}

/** The blocks merged into one lot for the ballpark, with the roads between them taken out. */
export const BALLPARK_BLOCKS = { i0: 1, i1: 2, j0: 3, j1: 4 };

export const BALLPARK_LOT = {
  x0: blockCenter(BALLPARK_BLOCKS.i0) - BLOCK_SIZE / 2,
  x1: blockCenter(BALLPARK_BLOCKS.i1) + BLOCK_SIZE / 2,
  z0: blockCenter(BALLPARK_BLOCKS.j0) - BLOCK_SIZE / 2,
  z1: blockCenter(BALLPARK_BLOCKS.j1) + BLOCK_SIZE / 2,
};

export function inBallparkBlocks(i: number, j: number): boolean {
  const { i0, i1, j0, j1 } = BALLPARK_BLOCKS;
  return i >= i0 && i <= i1 && j >= j0 && j <= j1;
}

export function inBallparkLot(x: number, z: number): boolean {
  const { x0, x1, z0, z1 } = BALLPARK_LOT;
  return x > x0 && x < x1 && z > z0 && z < z1;
}
