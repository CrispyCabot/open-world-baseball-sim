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
    keywords: ['streets', 'roads', 'blocks', 'traffic', 'park', 'plaza', 'buildings', 'world', 'spawn'],
    sections: [
      {
        title: 'Layout',
        blocks: [
          text(`The city is a ${blocks} by ${blocks} grid of ${BLOCK_SIZE} m blocks with ${ROAD_WIDTH} m roads between them: the original ${CORE_BLOCKS} by ${CORE_BLOCKS} core and ${OUTER_RINGS} rings of blocks round it, about ${Math.round(CITY_HALF * 2)} m across inside a boundary wall and a forest.`),
          list(
            'The park is the block in the middle of the core.',
            'The plaza, east of the park, has a crate climb, a plank bridge with a gap to jump and a low tunnel you have to crouch through.',
            'The ballpark fills the blocks south and south-west of the park, and the blocks round it are plots it can grow into.',
            'The car dealership fills a whole block of its own, and the mechanic sits in a wide building next to it.',
          ),
          text('The city is the same in every game; only what you buy changes it, as the ballpark grows over the blocks round it.'),
        ],
      },
      {
        title: 'Vehicles and traffic',
        blocks: [
          text('About half the curbs have a parked vehicle: sedans, SUVs, pickups, box trucks, buses and semis, some with trailers. Any of them can be driven. Traffic loops round the city on the right-hand side of the road and stops for you and for vehicles in its lane. A car knocked out of its lane pulls back in once it is still; wrecks and stranded cars are replaced later, out of sight.'),
        ],
      },
      {
        title: 'Buildings',
        blocks: [
          text('Some buildings have a door you can walk through. Inside, every floor is one store, and buildings with more than one floor have an elevator at the back. Stores, the dealership, the mechanic, Misters Pizza, barbershops, the gym and the batting cages all show on the city map.'),
        ],
      },
    ],
    related: ['map', 'driving', 'stores', 'homes'],
  };
}
