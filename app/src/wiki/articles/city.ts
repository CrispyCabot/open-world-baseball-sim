import { BLOCK_INDICES, BLOCK_SIZE, CITY_HALF, CORE_BLOCKS, OUTER_RINGS, ROAD_WIDTH } from '../../game/layout.js';
import { DISPATCH_DELAY, MAX_TOWED_LENGTH, MAX_TRUCKS, PASS_EVERY } from '../../game/streets/TowTrucks.js';
import { TRAFFIC_CARS } from '../../game/Traffic.js';
import { MAX_PARKED_TRAFFIC } from '../../game/vehicles/Fleet.js';
import { duration } from '../format.js';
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
          text('About half the curbs have a parked vehicle: sedans, SUVs, pickups, box trucks, buses and semis, some with trailers. Any of them can be driven, but none of them is yours: driving one off is stealing it, like taking a car out of traffic (see Crime and the police). Your own car to start with is parked across the road from where you start, and any car you park in your own garage becomes yours (see Homes).'),
          text(`${TRAFFIC_CARS} cars loop round the city on the right-hand side of the road and stop for you and for vehicles in their lane. A car knocked out of its lane pulls back in once it is still; wrecks and stranded cars are replaced later, out of sight. Now and then a car pulls into a free curb spot and parks, and from then on it is a parked car like any other, so the curbs fill up again as cars are taken or towed. Up to ${MAX_PARKED_TRAFFIC} cars parked this way stay at once; past that the oldest one far from you makes room.`),
          list(
            `Tow trucks are never parked. Every ${duration(PASS_EVERY[0])} to ${duration(PASS_EVERY[1])} one drives in from the edge of the map, crosses the city and leaves by another edge.`,
            `A wreck, or a badly damaged car that is not yours, left standing for ${duration(DISPATCH_DELAY)} gets a tow truck sent for it. The truck pulls up beside it, winches it onto its bed and drives it off the map, and both are gone. Up to ${MAX_TRUCKS} tow trucks are out at once.`,
            `Tow trucks leave alone anything moving, burning or on fire, anything in your garage or inside a building such as the mechanic's bay, the car you are in, the super car, and vehicles longer than ${MAX_TOWED_LENGTH} m, such as buses and semis with trailers. Your own cars are only towed once they are wrecks; the mechanic can buy them back.`,
            'A tow truck can be stolen like any car in traffic while its bed is empty.',
          ),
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
