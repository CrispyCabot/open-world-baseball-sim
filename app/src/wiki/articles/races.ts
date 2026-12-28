import { RACE_PRIZES, RACE_RIVALS, formatMoney } from '@owbs/shared';
import { BLOCK_SIZE, ROAD_WIDTH } from '../../game/layout.js';
import { ordinal } from '../../game/races/ordinal.js';
import { RACE } from '../../game/races/tuning.js';
import { POI_KINDS } from '../../game/worldmap/poiKinds.js';
import { list, table, text } from '../blocks.js';
import { keyFor } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function racesArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  return {
    id: 'races',
    title: 'Street races',
    group: 'City',
    summary: 'Racing rivals through the city: where to find a race, how it runs and what it pays.',
    keywords: ['race', 'races', 'racing', 'street race', 'checkpoint', 'finish', 'rival', 'flag', 'prize', 'rally coupe'],
    sections: [
      {
        title: 'Finding a race',
        blocks: [
          text(`Race starters wait on the pavement in a few spots round the city, marked with a ${POI_KINDS.race.name.toLowerCase()} flag on the minimap (at its rim when they are out of range) and on the city map. Walk up to one and press ${use} to race.`),
          text('A starter will not race while the police are after you or while you are delivering a pizza.'),
        ],
      },
      {
        title: 'The race',
        blocks: [
          list(
            `You are taken to a random course somewhere in the city and put at the wheel of a rally coupe on the grid, with ${RACE_RIVALS} rivals in the same car. Every car is the same, so it comes down to driving.`,
            `Lights count down from ${RACE.countdown}; the cars are held until they go green.`,
            `The course runs ${RACE.minRoads} to ${RACE.maxRoads} roads (${BLOCK_SIZE + ROAD_WIDTH} m from crossing to crossing) through the city's crossings, with a checkpoint at every turn and every ${RACE.checkpointGap} crossings. Drive through each checkpoint in order, within ${RACE.checkpointRadius} m of the middle of its crossing. The next one has a yellow arch over the road, the finish a chequered one, and the route to it is set on the road, the minimap and the map.`,
            'The top bar shows your place, the number of racers and the time. Traffic is out on the roads as usual.',
            `Stop and press ${use} to quit. Leaving the car or wrecking it ends the race too.`,
          ),
        ],
      },
      {
        title: 'Prizes',
        blocks: [
          text(`Entering costs nothing. The race pays as soon as you cross the finish line, then after ${RACE.afterFinish} s you are put back beside the starter on foot. The race cars are only lent for the race.`),
          table(
            ['Place', 'Prize'],
            RACE_PRIZES.map((prize, n) => [ordinal(n + 1), formatMoney(prize)]),
          ),
          text(`${ordinal(RACE_PRIZES.length + 1)} pays nothing. Saving during a race saves you standing beside the starter.`),
        ],
      },
    ],
    related: ['driving', 'map', 'crashes', 'money'],
  };
}
