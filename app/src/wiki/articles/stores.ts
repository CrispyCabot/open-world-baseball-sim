import { STORE_ITEMS, STORE_KIND_NAMES, STORE_KINDS, formatMoney, ownable, type StoreKind } from '@owbs/shared';
import { list, table, text } from '../blocks.js';
import { keyFor } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

const WHAT: Record<StoreKind, string> = {
  glove: 'Baseball gloves and mitts.',
  bat: 'Bats from tee-ball to pro wood and composite.',
  grocery: 'Everyday food, cheap and fast selling.',
  jewelry: 'Rings, chains and the like: few, slow, valuable sales.',
  car: 'The car dealership: cars to buy and drive out, and the super car.',
  pizza: 'Misters Pizza: pizzas, and the delivery job.',
  mechanic: 'Car parts on the walls, repairs and car customization in the bay.',
  barber: 'Haircuts, clothes and caps for your player.',
  gym: 'A bench press and a treadmill to train on, for a fee.',
  cages: 'A batting cage lane to train Contact in, for a fee.',
};

function priceRange(kind: StoreKind): string {
  const prices = STORE_ITEMS[kind].map((item) => item.price);
  if (prices.length === 0) return 'Services';
  return `${formatMoney(Math.min(...prices))} to ${formatMoney(Math.max(...prices))}`;
}

export function storesArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  return {
    id: 'stores',
    title: 'Stores and shopping',
    group: 'Stores',
    summary: 'The kinds of store, whole-floor stores, elevators and buying off the walls.',
    keywords: ['shop', 'store', 'buy', 'items', 'walls', 'floor', 'elevator', 'shelves', 'grocery', 'jewelry', 'glove', 'bat'],
    sections: [
      {
        title: 'Kinds of store',
        blocks: [
          table(
            ['Store', 'What it has', 'Wall prices', 'Can be bought'],
            STORE_KINDS.map((kind) => [STORE_KIND_NAMES[kind], WHAT[kind], priceRange(kind), ownable(kind) ? 'Yes' : 'No']),
          ),
          text('There is one car dealership, one Misters Pizza, one mechanic, one gym and one set of batting cages. Glove, bat, grocery and jewelry stores and barbershops are spread round the city, more of them near the park. Every one shows on the city map.'),
        ],
      },
      {
        title: 'Whole-floor stores',
        blocks: [
          text('Each enterable building has from one floor to as many as fit its height, and every floor is a single store filling the whole room, with its goods on the walls down both sides and along the back. In a building with more than one floor, walk to the elevator at the back and press ' + use + ' to pick a floor.'),
        ],
      },
      {
        title: 'Shopping',
        blocks: [
          list(
            `Walk up to an item on the wall and press ${use} to buy it at the price shown.`,
            `Press ${use} at the counter to open the store's screen: its wall stock, and the offer to buy the store.`,
            'What the screen counts as stock is exactly what stands on the walls, one item each.',
            'A store you do not own is always full, and its stock changes every so often; a car or jewel bought there stays gone until the stock changes.',
            'In a store you own you buy your own stock at the wholesale price.',
          ),
        ],
      },
    ],
    related: ['owning-stores', 'dealership', 'mechanic', 'pizza', 'barbershop'],
  };
}
