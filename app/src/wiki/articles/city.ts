import { BLOCK_INDICES, BLOCK_SIZE, CITY_HALF, CORE_BLOCKS, OUTER_RINGS, ROAD_WIDTH } from '../../game/layout.js';
import { list, text } from '../blocks.js';
import type { WikiArticle } from '../WikiArticle.js';

export function cityArticle(): WikiArticle {
  const blocks = BLOCK_INDICES.length;
  return {
    id: 'city',
    title: 'The city',
    group: 'City',
    summary: 'How the city is laid out, its traffic and the buildings you can walk into.',
    keywords: ['streets', 'roads', 'blocks', 'traffic', 'park', 'plaza', 'buildings', 'world', 'spawn', 'random', 'seed', 'map'],
    sections: [
      {
        title: 'Layout',
        blocks: [
          text(`The city is a ${blocks} by ${blocks} grid of ${BLOCK_SIZE} m blocks with ${ROAD_WIDTH} m roads between them: the original ${CORE_BLOCKS} by ${CORE_BLOCKS} core and ${OUTER_RINGS} rings of blocks round it, about ${Math.round(CITY_HALF * 2)} m across inside a boundary wall and a forest.`),
          list(
            'The park is the block in the middle of the core.',
            'The plaza, east of the park, has a crate climb, a plank bridge with a gap to jump and a low tunnel you have to crouch through.',
            'The ballpark fills the blocks south and south-west of the park, and the blocks round it are plots it can grow into.',
            'The car dealership fills a whole block of its own, and the mechanic has a block of two wide buildings.',
          ),
        ],
      },
      {
        title: 'A new city every game',
        blocks: [
          text('Every new game draws its own city from a seed saved with the profile, so a profile loads the same city every time while the next new game gets a different one. The street grid, the park, the plaza and the ballpark stay where they are; everything on the blocks changes: the buildings and their heights, which of them are stores, homes, the gym or the batting cages, the blocks the dealership and the mechanic fill, Misters Pizza, the trees, the street lamps and the parked vehicles.'),
          list(
            'Every kind of store, and homes for sale, always has at least one building off the ballpark plots, so however big the park grows there is one of each to visit.',
            'Stores and homes can also stand on the plots. The dealership, the mechanic, Misters Pizza, the gym and the batting cages never do.',
            'Games saved before random cities keep the classic city they started in, building for building.',
          ),
        ],
      },
      {
        title: 'Vehicles and traffic',
        blocks: [
          text('About half the curbs have a parked vehicle: sedans, SUVs, pickups, box trucks, buses and semis, some with trailers. Any of them can be driven. Cars in traffic can be stolen: see Crime and the police. Traffic loops round the city on the right-hand side of the road and stops for you and for vehicles in its lane. A car knocked out of its lane pulls back in once it is still; wrecks and stranded cars are replaced later, out of sight.'),
        ],
      },
      {
        title: 'Buildings',
        blocks: [
          text('Some buildings have a door you can walk through. Inside, every floor is one store, and buildings with more than one floor have an elevator at the back. Stores, the dealership, the mechanic, Misters Pizza, barbershops, the gym and the batting cages all show on the city map.'),
          text('Every city has one police station and one Sketchy Shop, both pinned on the minimap and the city map. Neither can be bought or used as a home.'),
        ],
      },
    ],
    related: ['map', 'driving', 'stores', 'homes', 'crime'],
  };
}
