import { TIER_PLOTS, type Plot, type StadiumTier } from '@owbs/shared';
import { blockTag } from '../City.js';
import { BALLPARK_LOT, BLOCK_SIZE, blockCenter } from '../layout.js';
import type { PlotSpec } from './PlotSpec.js';
import type { TierExpansion } from './TierExpansion.js';

const SIGN_INSET = BLOCK_SIZE / 2 - 1.2;

function spec(id: Plot, i: number, j: number, signSide: 1 | -1, where: string): PlotSpec {
  const cx = blockCenter(i);
  const cz = blockCenter(j);
  const half = BLOCK_SIZE / 2;
  return {
    id,
    block: { i, j },
    area: { x0: cx - half, x1: cx + half, z0: cz - half, z1: cz + half },
    sign: { x: cx + signSide * SIGN_INSET, z: cz + 4, heading: signSide * (Math.PI / 2) },
    where,
  };
}

export const PLOT_SPECS: Record<Plot, PlotSpec> = {
  westNorth: spec('westNorth', 0, 3, 1, 'Across the road west of the ballpark, level with first base'),
  westSouth: spec('westSouth', 0, 4, 1, 'Across the road west of the ballpark, level with right field'),
  eastNorth: spec('eastNorth', 3, 3, -1, 'Across the road east of the ballpark, level with third base'),
  eastSouth: spec('eastSouth', 3, 4, -1, 'Across the road east of the ballpark, level with left field'),
  farEastNorth: spec('farEastNorth', 4, 3, -1, 'Two blocks east of the ballpark, the north block'),
  farEastSouth: spec('farEastSouth', 4, 4, -1, 'Two blocks east of the ballpark, the south block'),
};

function blocksOf(tier: StadiumTier): string[] {
  return TIER_PLOTS[tier].map((plot) => blockTag(PLOT_SPECS[plot].block.i, PLOT_SPECS[plot].block.j));
}

const { z0, z1 } = BALLPARK_LOT;

export const TIER_EXPANSIONS: Partial<Record<StadiumTier, TierExpansion>> = {
  minorLeagues: { area: { x0: PLOT_SPECS.westNorth.area.x0, x1: BALLPARK_LOT.x0, z0, z1 }, blocks: blocksOf('minorLeagues') },
  majorLeagues: { area: { x0: BALLPARK_LOT.x1, x1: PLOT_SPECS.eastNorth.area.x1, z0, z1 }, blocks: blocksOf('majorLeagues') },
  spaceLeagues: { area: { x0: PLOT_SPECS.eastNorth.area.x1, x1: PLOT_SPECS.farEastNorth.area.x1, z0, z1 }, blocks: blocksOf('spaceLeagues') },
};
