import { PIZZA_JOB, STORE_ECONOMY, formatMoney } from '@owbs/shared';
import { list, text } from '../blocks.js';
import { keyFor } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function pizzaArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  return {
    id: 'pizza',
    title: 'Pizza delivery',
    group: 'Stores',
    summary: 'The Misters Pizza delivery job: how to get it, how a run works and what it pays.',
    keywords: ['pizza', 'delivery', 'job', 'work', 'misters', 'deliver', 'income', 'dog'],
    sections: [
      {
        title: 'Getting the job',
        blocks: [
          text(`Misters Pizza is the shop near the park with the black and white dog and a slice on its sign. Press ${use} at its counter and take a job as a delivery driver. The job costs nothing and is saved with your game; quit it from the same screen.`),
        ],
      },
      {
        title: 'A delivery',
        blocks: [
          list(
            'At the counter, Start a delivery. A customer is picked somewhere across town and the route to their door is set on the map, the minimap and the road, replacing any waypoint.',
            'Get there however you like; driving is quickest. The top bar shows what the delivery pays right now and the time left.',
            'Slow to a stop near the door, or walk up to it: you step out and walk the pizza to the door, and are paid there.',
            'One delivery at a time. Cancel it at the counter if you need to.',
          ),
        ],
      },
      {
        title: 'Pay',
        blocks: [
          text(`A delivery starts at ${formatMoney(PIZZA_JOB.base)}, plus ${formatMoney(PIZZA_JOB.perMetre * 100)} for every 100 m of the route and ${formatMoney(PIZZA_JOB.perTurn)} for every turn, times a random 0.85 to 1.2. It falls steadily to nothing over ${PIZZA_JOB.minSeconds} s plus ${PIZZA_JOB.secondsPerMetre} s for every metre of the route, so the faster you are the more you keep. Customers live ${PIZZA_JOB.minMetres} to ${PIZZA_JOB.maxMetres} m from the shop in a straight line.`),
          text(`Buy Misters Pizza (${formatMoney(STORE_ECONOMY.pizza.price)}) and every delivery pays ${formatMoney(PIZZA_JOB.ownerBonus)} more on top.`),
        ],
      },
    ],
    related: ['money', 'map', 'owning-stores'],
  };
}
