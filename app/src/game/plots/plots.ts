import { TIER_PLOTS, type Plot, type StadiumTier } from '@owbs/shared';
import { blockTag } from '../City.js';
import { BALLPARK_LOT, BLOCK_SIZE, blockCenter } from '../layout.js';
import type { PlotSpec } from './PlotSpec.js';
import type { TierExpansion } from './TierExpansion.js';

const SIGN_INSET = BLOCK_SIZE / 2 - 1.2;

/** A plot on block (i, j) whose sign stands on its east (1), west (-1) or north ('north') edge, facing the road. */
function spec(id: Plot, i: number, j: number, signSide: 1 | -1 | 'north', where: string): PlotSpec {
  const cx = blockCenter(i);
  const cz = blockCenter(j);
  const half = BLOCK_SIZE / 2;
  const sign =
    signSide === 'north'
      ? { x: cx + 4, z: cz - SIGN_INSET, heading: Math.PI }
      : { x: cx + signSide * SIGN_INSET, z: cz + 4, heading: signSide * (Math.PI / 2) };
  return { id, block: { i, j }, area: { x0: cx - half, x1: cx + half, z0: cz - half, z1: cz + half }, sign, where };
}

export const PLOT_SPECS: Record<Plot, PlotSpec> = {
  westNorth: spec('westNorth', 0, 3, 1, 'Across the road west of the ballpark, level with first base'),
  westSouth: spec('westSouth', 0, 4, 1, 'Across the road west of the ballpark, level with right field'),
  eastNorth: spec('eastNorth', 3, 3, -1, 'Across the road east of the ballpark, level with third base'),
  eastSouth: spec('eastSouth', 3, 4, -1, 'Across the road east of the ballpark, level with left field'),
  farEastNorth: spec('farEastNorth', 4, 3, -1, 'Two blocks east of the ballpark, the north block'),
  farEastSouth: spec('farEastSouth', 4, 4, -1, 'Two blocks east of the ballpark, the south block'),
  centreWest: spec('centreWest', 1, 5, 'north', 'Across the road south of the ballpark, behind right-centre field'),
  centreEast: spec('centreEast', 2, 5, 'north', 'Across the road south of the ballpark, behind left-centre field'),
  cornerWest: spec('cornerWest', 0, 5, 'north', 'West of the centre field plots, behind the right field corner'),
  cornerEast: spec('cornerEast', 3, 5, 'north', 'East of the centre field plots, behind the left field corner'),
  deepCentreWest: spec('deepCentreWest', 1, 6, 'north', 'South of the centre field plots, behind deep right-centre'),
  deepCentreEast: spec('deepCentreEast', 2, 6, 'north', 'South of the centre field plots, behind deep left-centre'),
  deepCornerWest: spec('deepCornerWest', 0, 6, 'north', 'South of the west outfield corner plot, behind the deep right field corner'),
  deepCornerEast: spec('deepCornerEast', 3, 6, 'north', 'South of the east outfield corner plot, behind the deep left field corner'),
};

function blocksOf(tier: StadiumTier): string[] {
  return TIER_PLOTS[tier].map((plot) => blockTag(PLOT_SPECS[plot].block.i, PLOT_SPECS[plot].block.j));
}

const { z0, z1 } = BALLPARK_LOT;
const WEST = PLOT_SPECS.westNorth.area;
const EAST = PLOT_SPECS.eastNorth.area;
const CENTRE = PLOT_SPECS.centreWest.area;
const DEEP = PLOT_SPECS.deepCentreWest.area;

/**
 * Minor Leagues takes the roads either side of the lot and the centre field blocks; Major Leagues the blocks either side
 * and the road along the centre field blocks' north edge; Space Leagues the far east column and the four blocks either
 * side of deep centre, outfield corners included, with the roads between them.
 */
export const TIER_EXPANSIONS: Partial<Record<StadiumTier, TierExpansion>> = {
  minorLeagues: { areas: [{ x0: WEST.x1, x1: EAST.x0, z0, z1: CENTRE.z1 }], blocks: blocksOf('minorLeagues') },
  majorLeagues: { areas: [{ x0: WEST.x0, x1: EAST.x1, z0, z1: CENTRE.z0 }], blocks: blocksOf('majorLeagues') },
  spaceLeagues: {
    areas: [
      { x0: EAST.x1, x1: PLOT_SPECS.farEastNorth.area.x1, z0, z1 },
      { x0: WEST.x0, x1: EAST.x1, z0: CENTRE.z0, z1: DEEP.z1 },
    ],
    blocks: blocksOf('spaceLeagues'),
  },
};
