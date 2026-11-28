export const BLOCKS = 5;
export const BLOCK_SIZE = 40;
export const ROAD_WIDTH = 14;
export const CURB_HEIGHT = 0.2;
export const CITY_HALF = (BLOCKS * BLOCK_SIZE + (BLOCKS + 1) * ROAD_WIDTH) / 2;
export const LANE_OFFSET = 2.25;
export const PARKING_OFFSET = 5.6;
export const PARK_BLOCK = { i: 2, j: 2 };
export const PLAZA_BLOCK = { i: 3, j: 2 };

export function roadCenter(k: number): number {
  return -CITY_HALF + ROAD_WIDTH / 2 + k * (BLOCK_SIZE + ROAD_WIDTH);
}

export function blockCenter(i: number): number {
  return -CITY_HALF + ROAD_WIDTH + BLOCK_SIZE / 2 + i * (BLOCK_SIZE + ROAD_WIDTH);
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
