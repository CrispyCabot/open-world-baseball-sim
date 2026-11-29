import { BLOCK_INDICES, BLOCK_SIZE, CITY_HALF, CORE_BLOCKS, OUTER_RINGS, ROAD_WIDTH } from '../../game/layout.js';
import { TOW_TUNING } from '../../game/streets/towTuning.js';
import { TRAFFIC_CARS } from '../../game/Traffic.js';
import { TRAFFIC } from '../../game/traffic/tuning.js';
import { MAX_PARKED_TRAFFIC } from '../../game/vehicles/Fleet.js';
import { duration, mph } from '../format.js';
import { list, text } from '../blocks.js';
import type { WikiArticle } from '../WikiArticle.js';

export function cityArticle(): WikiArticle {
  const tow = TOW_TUNING;
  const blocks = BLOCK_INDICES.length;
  return {
    id: 'city',
    title: 'The city',
    group: 'City',
    summary: 'How the city is laid out, its traffic and the buildings you can walk into.',
    keywords: ['streets', 'roads', 'blocks', 'traffic', 'park', 'plaza', 'buildings', 'world', 'spawn', 'random', 'seed', 'map', 'tow truck', 'tow', 'wreck'],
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
          text(`${TRAFFIC_CARS} cars loop round the city on the right-hand side of the road at up to ${mph(TRAFFIC.cruiseSpeed)}. Each looks along its own way ahead, round corners too, and keeps at least ${TRAFFIC.stopGap} m plus ${TRAFFIC.headway} s of travel behind whatever is in front, stopping for you on foot, for parked or crashed vehicles in its lane and for the car ahead. Where two cars' paths cross or merge, at a junction or a turn, the one that would get there later waits until the other is through, a car that could not get across because of a queue ahead waits short of the junction instead of blocking it, and a car never pulls back out or parks into a space that is taken. A car that touches another vehicle anyway crashes like any other: they push apart, dent, take damage and can catch fire and become wrecks. A car knocked out of its lane pulls back in once it is still and the lane is clear; wrecks and stranded cars are towed or replaced later, out of sight. Now and then a car pulls into a free curb spot and parks, and from then on it is a parked car like any other, so the curbs fill up again as cars are taken or towed. Up to ${MAX_PARKED_TRAFFIC} cars parked this way stay at once; past that the oldest one far from you makes room.`),
          list(
            `Tow trucks are never parked. Every ${duration(tow.passEvery[0])} to ${duration(tow.passEvery[1])} one drives in from the edge of the map, crosses the city and leaves by another edge, unless a wreck needs it on the way.`,
            `A wreck, or a badly damaged car that is not yours, is due a tow truck once it has stood for ${duration(tow.dispatchDelay)}, or ${duration(tow.pileUpDelay)} once ${tow.pileUp} or more are waiting. One truck works for every ${tow.wrecksPerTruck} wrecks due, up to ${tow.maxTowJobs} at once and ${tow.maxTrucks} tow trucks out in all, and a new one is sent every ${duration(tow.scanSeconds)} until there are enough.`,
            'A truck with an empty bed claims the closest wreck nobody else has claimed. It drives the streets to it and off the road if it has to, waits a moment for anything in its way and then shoves through traffic, other wrecks and debris. Bumps from other cars do it no harm, though a crash with you or a nearby blast knocks it out for good, and it always stops for you.',
            `It pulls up beside the wreck, winches it onto its bed and drives it off the map, and both are gone. A truck that gets no closer for ${duration(tow.stuckSeconds)}, on the way in or the way out, has the wreck put straight on its bed and moves to a clear spot further along its way, out of your sight when it can.`,
            `Tow trucks leave alone anything moving, burning or on fire, anything in your garage or inside a building such as the mechanic's bay, the car you are in, the super car, and vehicles longer than ${tow.maxTowedLength} m, such as buses and semis with trailers. Your own cars are only towed once they are wrecks; the mechanic can buy them back.`,
            'Tow trucks show on the minimap as flashing amber dots, and working ones out of range sit on its rim. The city map marks every one, with what it is doing.',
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
