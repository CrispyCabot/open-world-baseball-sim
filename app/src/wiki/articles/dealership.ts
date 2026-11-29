import { CAR_MODELS, CAR_STATS, SPECIAL_CAR_PRICES, STORE_ECONOMY, formatMoney, gameModeRules } from '@owbs/shared';
import { list, table, text } from '../blocks.js';
import { keyFor, mph, percent } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function dealershipArticle({ controls, touch, mode }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  const rules = gameModeRules(mode);
  return {
    id: 'dealership',
    title: 'The car dealership',
    group: 'Stores',
    summary: 'Buying cars, the super car on its turntable, and owning the dealership.',
    keywords: ['car', 'dealership', 'buy car', 'showroom', 'super car', 'rocket gt', 'limo', 'monster', 'muscle', 'roadster'],
    sections: [
      {
        title: 'The showroom',
        blocks: [
          text(`The dealership fills a whole city block with one tall showroom, a car in every bay. Walk up to one and press ${use} to see its price and stats, then buy it: you are put in the driver's seat to drive it straight out of the door. Cars you buy are yours: they stay in the city and are saved with your game, and only cars you own can be customized at the mechanic.`),
          text('The bays restock with different models every so often, so a car you bought leaves its bay empty for a while.'),
          table(
            ['Car', 'Price', 'Top speed', 'Acceleration', 'Toughness', 'Notes'],
            CAR_MODELS.map((model) => {
              const car = CAR_STATS[model];
              return [car.name, formatMoney(car.price), mph(car.topSpeed), car.acceleration, car.toughness, `${car.blurb}${car.boost ? '. Has a boost' : ''}`];
            }),
          ),
        ],
      },
      {
        title: 'The super car',
        blocks: [
          text(
            rules.specialCarsUnlocked
              ? `The super car spins on a spotlit turntable by the door. In ${rules.name} it is free: its screen seats you in it, repaired, in the bay, as often as you like.`
              : `The super car spins on a spotlit turntable by the door. In ${rules.name} it costs ${formatMoney(SPECIAL_CAR_PRICES.superCar)}, and this is the only place to buy it. Buying it seats you in it in the bay, ready to drive out, and it leaves the turntable.`,
          ),
        ],
      },
      {
        title: 'Owning the dealership',
        blocks: [
          list(
            `It costs ${formatMoney(STORE_ECONOMY.car.price)} and sells a car about every ${Math.round(STORE_ECONOMY.car.saleSeconds / 60)} minutes at the first tier.`,
            `As the owner you buy its cars at ${percent(STORE_ECONOMY.car.wholesale)} of the sticker price.`,
            'Upgrades, restocking and marketing work as in any other store.',
          ),
        ],
      },
    ],
    related: ['driving', 'mechanic', 'owning-stores'],
  };
}
