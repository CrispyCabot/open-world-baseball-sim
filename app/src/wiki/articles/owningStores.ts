import {
  CAR_LOOK_OWNER_SHARE,
  MARKETING_SECONDS,
  MARKETING_SHARE,
  MARKETING_SPEED,
  OFFLINE_CAP_SECONDS,
  PIZZA_JOB,
  REPAIR,
  STORE_ECONOMY,
  STORE_ITEMS,
  STORE_KIND_NAMES,
  STORE_KINDS,
  STORE_MANAGER,
  STORE_TIER_COSTS,
  STORE_TIER_EARNINGS,
  STORE_TIER_NAMES,
  STORE_TIER_SPEED,
  formatMoney,
  managerFee,
  ownable,
  saleInterval,
  salePrice,
  unitCost,
  type StoreKind,
} from '@owbs/shared';
import { list, table, text } from '../blocks.js';
import { duration, keyFor, percent, times } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

/** The same expected takings the store's buy screen shows: a full wall selling nonstop, before restocks. */
function hourly(kind: StoreKind, tier: number): number {
  const list = STORE_ITEMS[kind];
  const average = list.reduce((sum, item) => sum + salePrice(item.price, tier), 0) / Math.max(1, list.length);
  return Math.round((average * 3600) / saleInterval(kind, tier, false));
}

export function owningStoresArticle({ controls, touch }: WikiContext): WikiArticle {
  const kinds = STORE_KINDS.filter(ownable).sort((a, b) => STORE_ECONOMY[a].price - STORE_ECONOMY[b].price);
  const use = touch ? 'Use' : keyFor(controls, 'use');
  return {
    id: 'owning-stores',
    title: 'Owning stores',
    group: 'Stores',
    summary: 'Buying a store, its cash and takings, taking profits, hiring a manager, upgrades, restocking, marketing, selling and earning while away.',
    keywords: ['manager', 'hire', 'auto restock', 'staff', 'own', 'buy store', 'upgrade', 'tier', 'restock', 'truck', 'marketing', 'campaign', 'sell', 'income', 'offline', 'wholesale', 'passive', 'profits', 'take profits', 'cash', 'takings', 'stats', 'sale feed', 'time accelerator', 'plot'],
    sections: [
      {
        title: 'Buying a store',
        blocks: [
          text(`Press ${use} at a store's counter and buy it from its screen. From then on the same counter opens its management screen. Barbershops, the gym and the batting cages only sell a service and cannot be bought.`),
          table(
            ['Store', 'Price', 'Items per wall slot', 'One sale every at 1x', 'Restock per unit', 'Earns about'],
            kinds.map((kind) => {
              const economy = STORE_ECONOMY[kind];
              return [STORE_KIND_NAMES[kind], formatMoney(economy.price), economy.slotUnits, duration(economy.saleSeconds), formatMoney(unitCost(kind)), `${formatMoney(hourly(kind, 0))} an hour`];
            }),
          ),
          text('The hourly figure is a full wall selling nonstop at the first tier at 1x time, before restock costs. Every item in stock is one item you can see on the wall.'),
        ],
      },
      {
        title: 'Selling and restocking',
        blocks: [
          list(
            'An owned store sells one item off its walls at a time, whether you are there or not, and that item disappears from the shelf.',
            'Sales follow the game clock: with the time accelerator at 10x a store sells ten times as fast. While the game is paused, or the clock is stopped, nothing sells.',
            'Each sale shows for a moment in the corner of the screen: the store, the item and what it took. Quick bursts of sales gather into one line per store.',
            'Its walls only refill when you restock, or its manager does (see Hiring a manager). Restocking costs the wholesale price of every missing item, paid from the store\'s cash first and the rest from your money; a semi drives in from the edge of the city, parks at the curb, unloads crates and drives off again, and the walls fill when it is done.',
            'Restock before the walls run dry, or the store stops earning, or hire a manager to do it.',
            `Stores keep trading while the game is closed, for up to ${duration(OFFLINE_CAP_SECONDS)} at the normal pace, and tell you what they took when you come back.`,
          ),
        ],
      },
      {
        title: 'Cash and profits',
        blocks: [
          list(
            'What a store takes stays in the store as its cash. Press Take profits on its management screen to move the cash into your money.',
            'The management screen also shows the store\'s books: the cash it holds, its takings and items sold on the current game day, its takings of all time, what its restocks and managers have cost and its profit (takings less both).',
          ),
        ],
      },
      {
        title: 'Hiring a manager',
        blocks: [
          text(
            `A store's management screen can hire a manager, who walks the shop floor in a vest, tie and name badge with a clipboard and keeps the walls stocked. The hiring fee is ${percent(STORE_MANAGER.hireShare)} of the store's price, paid from the store's cash first and the rest from your money, and the manager keeps ${percent(STORE_MANAGER.cut)} of what every sale makes over the item's wholesale cost, so running a store yourself still earns more.`,
          ),
          list(
            `Once the walls are down to ${percent(STORE_MANAGER.restockBelow)} of what they hold, the manager restocks at the normal wholesale price, straight onto the shelves with no truck, as soon as the store's cash covers at least ${percent(STORE_MANAGER.batch)} of the wall (or all that is missing).`,
            'A manager only ever spends the store\'s cash, never your money. When the cash is too low the manager waits, and the management screen says how much more is needed.',
            'Take profits leaves enough cash in the store to refill what has sold, so the manager can always restock.',
            'Managers work on the game clock like sales, while you are elsewhere and while the game is closed. Each restock shows briefly in the sale feed, and the books show everything paid to managers.',
            'Letting a manager go is free; restocking is up to you again. Selling the store lets its manager go too.',
          ),
          table(
            ['Store', 'Hiring fee'],
            kinds.map((kind) => [STORE_KIND_NAMES[kind], formatMoney(managerFee(kind))]),
          ),
        ],
      },
      {
        title: 'Upgrades',
        blocks: [
          text('Each store has four tiers with a better look. An upgrade costs a share of the store\'s price and makes items sell for more and more often.'),
          table(
            ['Tier', 'Cost (share of the store\'s price)', 'Sale prices', 'Sale speed'],
            STORE_TIER_COSTS.map((cost, tier) => [`Tier ${tier + 1}`, tier === 0 ? 'Comes with the store' : percent(cost), times(STORE_TIER_EARNINGS[tier] ?? 1), times(STORE_TIER_SPEED[tier] ?? 1)]),
          ),
          table(
            ['Store', 'Tier names'],
            kinds.map((kind) => [STORE_KIND_NAMES[kind], STORE_TIER_NAMES[kind].join(', ')]),
          ),
        ],
      },
      {
        title: 'Marketing',
        blocks: [
          text(`A marketing campaign costs ${percent(MARKETING_SHARE)} of the store's price and makes it sell ${MARKETING_SPEED} times as fast for ${duration(MARKETING_SECONDS)}.`),
        ],
      },
      {
        title: 'Selling a store',
        blocks: [
          text('Selling a store back refunds everything you have spent on it, the price and every upgrade, and hands over the cash it holds. You cannot sell while a restock truck is on its way.'),
          text('In a random city some stores stand on ballpark plots, and their screen says which plot and at which tier the park grows into it. The park cannot grow there while you own the store, so sell it first; when the park grows in, the store is torn down with its stock and leaves the city map.'),
        ],
      },
      {
        title: 'Owner perks',
        blocks: [
          list(
            'You buy your own store\'s stock at wholesale, including cars at the dealership you own.',
            `Owning the mechanic takes ${percent(REPAIR.ownerDiscount)} off repairs and ${percent(1 - CAR_LOOK_OWNER_SHARE)} off car customization.`,
            `Owning Misters Pizza adds ${formatMoney(PIZZA_JOB.ownerBonus)} to every pizza you deliver.`,
          ),
        ],
      },
    ],
    related: ['stores', 'money', 'dealership', 'mechanic', 'pizza'],
  };
}
