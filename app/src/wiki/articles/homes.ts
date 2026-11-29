import { HOME_PRICING, HOME_TIERS, HOME_TIER_SPECS, formatMoney, homeTierPrice } from '@owbs/shared';
import { DAYBREAK } from '../../game/time/GameClock.js';
import { formatTime } from '../../game/time/formatTime.js';
import { list, table, text } from '../blocks.js';
import { keyFor, percent } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function homesArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  const { location } = HOME_PRICING;
  const example = 300 * HOME_PRICING.perSquareMetre;
  return {
    id: 'homes',
    title: 'Homes',
    group: 'City',
    summary: 'Buying a city building as a home, its garage and bed, and its upgrade tiers.',
    keywords: ['own car', 'claim', 'home', 'house', 'apartment', 'property', 'garage', 'bed', 'sleep', 'keypad', 'starter', 'comfortable', 'luxury', 'real estate', 'sell home'],
    sections: [
      {
        title: 'Buying a home',
        blocks: [
          text(`Almost every city building that is not a store is for sale as a home. In the classic city that leaves out the ballpark's plots; in a random city homes stand on the plots too, until the park grows into them. Walk up to its front door and the prompt shows the price: press ${use} to open its screen and buy it.`),
          text(`A home costs ${formatMoney(HOME_PRICING.base)} plus ${formatMoney(HOME_PRICING.perSquareMetre)} for every square metre of its footprint, times ${location.nearPark} on the blocks round the park, ${location.core} elsewhere in the core and ${location.outer} in the outer rings, rounded to ${formatMoney(HOME_PRICING.step)}. A 300 square metre building in the outer rings is ${formatMoney(HOME_PRICING.base + example)}.`),
          text('Homes cannot be sold back. Your homes show as pins on the minimap and on the city map.'),
        ],
      },
      {
        title: 'Inside',
        blocks: [
          list(
            'The ground floor is a drive-in garage: its door slides up as you come near, so drive any car in and park it in a marked spot. Cars you leave there are saved where they stand, and tow trucks never take them.',
            'Any car you park in your garage and step out of becomes yours: a parked car you stole, one out of traffic or a showroom car. It is no longer stolen, it is saved with your game, the mechanic can do it up, and if it is wrecked or towed the mechanic can rebuild it or buy it back. Wanted stars you already have stay until they cool off.',
            `Press ${use} at the elevator in the garage to go up to the living room, with its kitchen, sofa, TV and bed.`,
            `The phone on the coffee table calls the fixer, who clears your wanted level for a fee that rises with your stars once the police have lost you and did not see you go in. See Crime and the police.`,
            `At the bed, ${use} sleeps until ${formatTime(DAYBREAK)} the next morning. This needs automatic day and night, so in Sandbox it only works while that switch is on.`,
          ),
        ],
      },
      {
        title: 'Upgrades',
        blocks: [
          text(`Owned homes are upgraded at the keypad beside the garage door, one tier at a time. An upgrade costs a share of the home's price, refurnishes both floors and restyles the garage door.`),
          table(
            ['Tier', 'Cost', 'Garage spots', 'What you get'],
            HOME_TIERS.map((tier) => {
              const spec = HOME_TIER_SPECS[tier];
              return [spec.name, spec.share === 0 ? 'Comes with the home' : `${percent(spec.share)} of the price`, spec.spots, spec.blurb];
            }),
          ),
          text(`For a ${formatMoney(100_000)} home that is ${HOME_TIERS.slice(1).map((tier) => `${formatMoney(homeTierPrice(100_000, tier))} for ${HOME_TIER_SPECS[tier].name}`).join(' and ')}.`),
        ],
      },
      {
        title: 'Selling a home',
        blocks: [
          text(`Sell the home from its screen at the keypad. It pays back everything you spent on it, the price and every upgrade, and the building goes back to being one the city sells. Drive every car out of the garage first. A home on a ballpark plot has to be sold before the park can grow into that plot.`),
        ],
      },
    ],
    related: ['city', 'day-night', 'money', 'saving', 'crime'],
  };
}
