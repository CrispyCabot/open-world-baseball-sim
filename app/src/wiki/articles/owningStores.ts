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
  STORE_TIER_COSTS,
  STORE_TIER_EARNINGS,
  STORE_TIER_NAMES,
  STORE_TIER_SPEED,
  formatMoney,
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
    summary: 'Buying a store, upgrades, restocking, marketing, selling and earning while away.',
    keywords: ['own', 'buy store', 'upgrade', 'tier', 'restock', 'truck', 'marketing', 'campaign', 'sell', 'income', 'offline', 'wholesale', 'passive'],
    sections: [
      {
        title: 'Buying a store',
        blocks: [
          text(`Press ${use} at a store's counter and buy it from its screen. From then on the same counter opens its management screen. Barbershops, the gym and the batting cages only sell a service and cannot be bought.`),
          table(
            ['Store', 'Price', 'Units per wall slot', 'One sale every', 'Restock per unit', 'Earns about'],
            kinds.map((kind) => {
              const economy = STORE_ECONOMY[kind];
              return [STORE_KIND_NAMES[kind], formatMoney(economy.price), economy.slotUnits, duration(economy.saleSeconds), formatMoney(unitCost(kind)), `${formatMoney(hourly(kind, 0))} an hour`];
            }),
          ),
          text('The hourly figure is a full wall selling nonstop at the first tier, before restock costs.'),
        ],
      },
      {
        title: 'Selling and restocking',
        blocks: [
          list(
            'An owned store sells one unit off its walls at a time, on its own clock, whether you are there or not.',
            'Its walls only refill when you restock. Restocking costs the wholesale price of every empty unit; a semi drives in from the edge of the city, parks at the curb, unloads crates and drives off again, and the walls fill when it is done.',
            'Restock before the walls run dry, or the store stops earning.',
            `Stores keep trading while the game is closed, for up to ${duration(OFFLINE_CAP_SECONDS)}, and tell you what they made when you come back.`,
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
        blocks: [text('Selling a store back refunds everything you have spent on it: the price and every upgrade. You cannot sell while a restock truck is on its way.')],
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
