import {
  BAIL_SHARES,
  FIXER_MINIMUM_PER_STAR,
  FIXER_SHARES,
  OFFICERS_BY_LEVEL,
  SHOT_HEAT,
  SKETCHY_SHOP,
  STOLEN_VEHICLE_VALUES,
  WANTED_LEVELS,
  WANTED_THRESHOLDS,
  formatMoney,
} from '@owbs/shared';
import { POLICE_CAR } from '../../game/crime/policeCar.js';
import { POLICE } from '../../game/crime/tuning.js';
import { vehicleSpec } from '../../game/vehicles/kinds.js';
import { list, table, text } from '../blocks.js';
import { duration, keyFor, mph, percent } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function crimeArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  const steal = touch ? 'Steal' : keyFor(controls, 'steal');
  const shoot = touch ? 'Shoot' : 'left click';
  const levels = Array.from({ length: WANTED_LEVELS }, (_, index) => index + 1);
  const cars = Object.entries(STOLEN_VEHICLE_VALUES).sort((a, b) => a[1] - b[1]);
  return {
    id: 'crime',
    title: 'Crime and the police',
    group: 'City',
    summary: 'Shoplifting and stealing cars, the wanted level, the police, the Sketchy Shop, the fixer on your phone and jail.',
    keywords: ['crime', 'steal', 'shoplift', 'theft', 'police', 'cop', 'wanted', 'stars', 'heat', 'arrest', 'jail', 'bail', 'tase', 'gun', 'shoot', 'sketchy', 'fence', 'fixer', 'phone', 'carjack', 'escape'],
    sections: [
      {
        title: 'Stealing',
        blocks: [
          list(
            `Shoplifting: in any store you do not own, walk up to an item on the wall and press ${steal} instead of buying it. It goes in your pockets at its shelf price. You can never steal from a store you own.`,
            `Showroom cars: at the dealership, press ${steal} beside a car on the floor. It waits at the exit bay like a bought one and you drive straight off in it.`,
            `Carjacking: stand in the way of a car in traffic and it stops for you; while it is stopped or crawling, step up to its cab and press ${use}. You take the wheel and drive off. Parked cars at the curbs are free to drive and are not a crime.`,
          ),
          text(`A stolen car is never yours to keep: it is not saved, it does not go in your garage, and one you leave more than a few blocks behind is towed. Loading a game while in one puts you on foot where it was.`),
          table(['Vehicle', 'Value'], [...cars.map(([kind, value]) => [vehicleSpec(kind as Parameters<typeof vehicleSpec>[0]).name, formatMoney(value)]), ['Showroom cars', 'Their sticker price']]),
        ],
      },
      {
        title: 'Heat and the wanted level',
        blocks: [
          text(`Every crime adds its value to your heat, and crimes stack: an apple and then a getaway car is the price of both. Every shot that hits an officer or a police car adds ${formatMoney(SHOT_HEAT)} more. Heat sets your wanted level, up to ${WANTED_LEVELS} stars, shown at the top of the screen; the level sets how many officers come for you.`),
          table(
            ['Stars', 'Heat from', 'Officers', 'Bail', 'Fixer'],
            levels.map((level) => [
              level,
              formatMoney(WANTED_THRESHOLDS[level - 1] ?? 0),
              OFFICERS_BY_LEVEL[level] ?? 0,
              percent(BAIL_SHARES[level] ?? 0),
              `${percent(FIXER_SHARES[level] ?? 0)}, at least ${formatMoney(FIXER_MINIMUM_PER_STAR * level)}`,
            ]),
          ),
          text('Heat never fades on its own. It only clears with a call to the fixer or a trip to jail.'),
        ],
      },
      {
        title: 'The police',
        blocks: [
          list(
            `There is one police station in the city, with a blue pin on the minimap and the city map. When you are wanted, officers walk out of it one by one, ${duration(POLICE.dispatchGap)} apart, get into their cars and drive to you along the roads. They only exist while you are wanted.`,
            `Police cars top out at ${mph(POLICE_CAR.maxSpeed)} and are ${POLICE_CAR.toughness} times as tough as an ordinary car, so they ram you to wreck your car and get you out of it. They flash red and blue and show on the minimap.`,
            `Once you are on foot and close, an officer gets out and runs at you. If one touches you, you are tased and arrested ${duration(POLICE.taseFreeze)} later.`,
            `Officers see up to ${POLICE.sight} m, but not through buildings or vehicles. For ${duration(POLICE.tipSeconds)} after each crime, witnesses keep telling them where you are wherever you hide.`,
            `Out of every officer's sight for ${duration(POLICE.loseAfter)} with no tip running, they have lost you: they search the streets round where you were last seen. The stars read Searching while they look and Lost once they have lost you.`,
          ),
        ],
      },
      {
        title: 'Getting away: the phone',
        blocks: [
          text(`The only way to clear your stars without jail is to get home undetected and call the fixer from the phone on the coffee table in your living room (press ${use} beside it). Undetected means all of these:`),
          list(
            `No officer can see you, and none has for ${duration(POLICE.loseAfter)}.`,
            'No witness tip is running.',
            `The police did not see you go in. Go into a home while seen, or within ${duration(POLICE.seenGoingIn)} of being seen, and they watch it: you have to leave, lose them and come back.`,
          ),
          text(`The fixer charges a share of the money in hand that grows with your stars (see the table above), at least ${formatMoney(FIXER_MINIMUM_PER_STAR)} per star, and never more than you have. At ${WANTED_LEVELS} stars it is everything. Cash sitting in your stores is not counted. Pay and the stars are gone; the officers still out drive off.`),
        ],
      },
      {
        title: 'Jail and bail',
        blocks: [
          text(`Arrested, you are taken to a cell at the station. Your heat and everything in your pockets are gone. To get out, pay bail: a share of the money in hand set by your stars when you were caught (see the table above), never counting store cash. You stay in the cell until you pay, even across a save.`),
        ],
      },
      {
        title: 'The Sketchy Shop',
        blocks: [
          list(
            `One small purple-pinned shop in the city buys stolen goods, no questions asked. Press ${use} at its door to sell items from your pockets for ${percent(SKETCHY_SHOP.itemShare)} of their shelf price, one at a time or all at once.`,
            `Drive a stolen car up to its door and stop to sell it for ${percent(SKETCHY_SHOP.carShare)} of its value.`,
            `It also sells a gun for ${formatMoney(SKETCHY_SHOP.gunPrice)}. It is yours for good and saved with your game.`,
          ),
          text('Selling at the shop does not clear your stars.'),
        ],
      },
      {
        title: 'The gun',
        blocks: [
          text(`While the police are out and you are on foot, a crosshair shows and ${shoot} fires the way the camera looks, up to ${POLICE.gunRange} m, one shot every ${duration(POLICE.gunCooldown)}. A hit on an officer knocks them down for ${duration(POLICE.knockedDown)}; ${POLICE.hitsToDisable} hits on a police car put it out of action and its officer has to chase you on foot. Every hit adds to your heat, so fighting back brings more police.`),
        ],
      },
    ],
    related: ['homes', 'money', 'city', 'driving', 'crashes', 'dealership'],
  };
}
