import type { CityDesign } from './CityDesign.js';
import { garageSites } from './garages/sites.js';
import { BIG_LOTS, BLOCK_INDICES, DEALERSHIP_BLOCK, MECHANIC_BLOCK, PARK_BLOCK, PLAZA_BLOCK, inBallparkBlocks, isCoreBlock } from './layout.js';
import { PLOT_SPECS } from './plots/plots.js';
import { createRandom, type Random } from './random.js';

/** The classic city draws its garages from a seed of their own, so nothing it had before moves. */
const CLASSIC_GARAGE_SEED = 61327;

const CLASSIC: CityDesign = {
  seed: null,
  coreSeed: 20271,
  outerSeed: 40543,
  bigLotSeed: 77003,
  fleetSeed: 9031,
  buildingSalt: 'owbs-buildings-1',
  bigLots: BIG_LOTS,
  dealershipBlock: DEALERSHIP_BLOCK,
  mechanicBlock: MECHANIC_BLOCK,
  garages: garageSites(createRandom(CLASSIC_GARAGE_SEED)),
};

/** A fresh seed for a new game's city. */
export function newCitySeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * 0x100000000);
}

function draw(random: Random): number {
  return Math.floor(random() * 0x7fffffff);
}

/** Core blocks that are not the park, the plaza, the ballpark or a plot, so a one-off building there is always reachable. */
export function freeCoreBlocks(): { i: number; j: number }[] {
  const plots = Object.values(PLOT_SPECS).map((plot) => plot.block);
  return BLOCK_INDICES.flatMap((i) => BLOCK_INDICES.map((j) => ({ i, j }))).filter(
    ({ i, j }) =>
      isCoreBlock(i, j) &&
      !inBallparkBlocks(i, j) &&
      !(i === PARK_BLOCK.i && j === PARK_BLOCK.j) &&
      !(i === PLAZA_BLOCK.i && j === PLAZA_BLOCK.j) &&
      !plots.some((plot) => plot.i === i && plot.j === j),
  );
}

/** The city for a seed; null gives the classic city, unchanged, so older saves keep every building where it was. */
export function cityDesign(seed: number | null): CityDesign {
  if (seed === null) return CLASSIC;
  const random = createRandom(seed);
  const blocks = freeCoreBlocks();
  const dealership = blocks.splice(Math.floor(random() * blocks.length), 1)[0] ?? DEALERSHIP_BLOCK;
  const mechanic = blocks[Math.floor(random() * blocks.length)] ?? MECHANIC_BLOCK;
  return {
    seed,
    coreSeed: draw(random),
    outerSeed: draw(random),
    bigLotSeed: draw(random),
    fleetSeed: draw(random),
    buildingSalt: `owbs-buildings-${seed}`,
    bigLots: [
      { ...dealership, widths: 1, depths: 1 },
      { ...mechanic, widths: 1, depths: 2 },
    ],
    dealershipBlock: dealership,
    mechanicBlock: mechanic,
    garages: garageSites(createRandom(draw(random))),
  };
}

/** Leaves out any garage whose block holds a home or store the save owns, so a city that gained garages keeps them. */
export function withoutOwned(design: CityDesign, owned: readonly string[]): CityDesign {
  const garages = design.garages.filter(({ i, j }) => !owned.some((id) => id.startsWith(`${i},${j}:`)));
  return garages.length === design.garages.length ? design : { ...design, garages };
}
