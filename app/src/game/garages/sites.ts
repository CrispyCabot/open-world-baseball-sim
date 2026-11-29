import type { Area } from '../Area.js';
import { BALLPARK_LOT, BLOCK_INDICES, BLOCK_SIZE, FIRST_BLOCK, LAST_BLOCK, ROAD_WIDTH, blockCenter, inBallparkBlocks, isCoreBlock } from '../layout.js';
import { PLOT_SPECS, TIER_EXPANSIONS } from '../plots/plots.js';
import type { Random } from '../random.js';
import type { GarageSite } from './GarageSite.js';
import { GARAGE_COUNT, GARAGE_DECKS, RAMP_LANE } from './layout.js';

const SIDES: readonly [GarageSite['side'], number][] = [
  ['north', 0],
  ['south', Math.PI],
  ['west', Math.PI / 2],
  ['east', -Math.PI / 2],
];

function blockArea(i: number, j: number): Area {
  const half = BLOCK_SIZE / 2;
  return { x0: blockCenter(i) - half, x1: blockCenter(i) + half, z0: blockCenter(j) - half, z1: blockCenter(j) + half };
}

function overlaps(a: Area, b: Area): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;
}

function within(area: Area, x: number, z: number): boolean {
  return x > area.x0 && x < area.x1 && z > area.z0 && z < area.z1;
}

/**
 * The entrance side of a garage on block (i, j): its driveway must not cross anything the ballpark can grow over, and
 * the roof jump, off the front-left corner, should fly over the city rather than at its boundary wall.
 */
function bestSide(i: number, j: number, blocked: readonly Area[], random: Random): GarageSite['side'] {
  let best: GarageSite['side'] = 'north';
  let bestScore = -Infinity;
  for (const [side, heading] of SIDES) {
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    const out = BLOCK_SIZE / 2 + ROAD_WIDTH / 2;
    const roadX = blockCenter(i) - sin * out + cos * RAMP_LANE;
    const roadZ = blockCenter(j) - cos * out - sin * RAMP_LANE;
    const di = Math.round(-(cos + sin));
    const dj = Math.round(sin - cos);
    const landing = i + di >= FIRST_BLOCK && i + di <= LAST_BLOCK && j + dj >= FIRST_BLOCK && j + dj <= LAST_BLOCK;
    const score = (blocked.some((area) => within(area, roadX, roadZ)) ? -1000 : 0) + (landing ? 0 : -100) + random();
    if (score > bestScore) {
      bestScore = score;
      best = side;
    }
  }
  return best;
}

/**
 * Two to four parking garages, on outer-ring blocks clear of the ballpark and every plot so no plot, store or
 * landmark the rest of the city places ever lands on one, spread at least three blocks apart where they fit.
 */
export function garageSites(random: Random): GarageSite[] {
  const blocked = [BALLPARK_LOT, ...Object.values(PLOT_SPECS).map((plot) => plot.area), ...Object.values(TIER_EXPANSIONS).flatMap((grown) => grown.areas)];
  const candidates = BLOCK_INDICES.flatMap((i) => BLOCK_INDICES.map((j) => ({ i, j }))).filter(
    ({ i, j }) => !isCoreBlock(i, j) && !inBallparkBlocks(i, j) && !blocked.some((area) => overlaps(area, blockArea(i, j))),
  );
  for (let n = candidates.length - 1; n > 0; n--) {
    const swap = Math.floor(random() * (n + 1));
    [candidates[n], candidates[swap]] = [candidates[swap]!, candidates[n]!];
  }
  const count = GARAGE_COUNT[0] + Math.floor(random() * (GARAGE_COUNT[1] - GARAGE_COUNT[0] + 1));
  const chosen: { i: number; j: number }[] = [];
  for (const spacing of [3, 2]) {
    for (const block of candidates) {
      if (chosen.length >= count) break;
      if (chosen.some((other) => Math.max(Math.abs(other.i - block.i), Math.abs(other.j - block.j)) < spacing)) continue;
      chosen.push(block);
    }
  }
  return chosen.map(({ i, j }) => ({ i, j, side: bestSide(i, j, blocked, random), decks: GARAGE_DECKS[0] + Math.floor(random() * (GARAGE_DECKS[1] - GARAGE_DECKS[0] + 1)) }));
}
