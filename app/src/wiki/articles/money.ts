import {
  BALLPARK_PRICE,
  CHAMPIONSHIP_PRIZES,
  CONCESSION_LEVELS,
  FACILITY_PRICES,
  GAME_MODES,
  OFFLINE_CAP_SECONDS,
  PIZZA_JOB,
  PLOT_PRICES,
  PRACTICE_MINUTES,
  PRACTICE_PRICE,
  SCOUT_PAY,
  SEASON_WIN_PRIZES,
  SIMULATED_PRIZE_SHARE,
  SKETCHY_SHOP,
  SPECIAL_CAR_PRICES,
  STORE_ECONOMY,
  STORE_KIND_NAMES,
  STORE_KINDS,
  STORE_MANAGER,
  STANDARD_STARTING_MONEY,
  TIER_PRICES,
  formatMoney,
  gameModeRules,
  ownable,
} from '@owbs/shared';
import { list, table, text } from '../blocks.js';
import { duration, percent } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';

const sum = (prices: Record<string, number>) => Object.values(prices).reduce((total, price) => total + price, 0);

export function moneyArticle(): WikiArticle {
  const stores = STORE_KINDS.filter(ownable).sort((a, b) => STORE_ECONOMY[a].price - STORE_ECONOMY[b].price);
  const affordable = stores.filter((kind) => STORE_ECONOMY[kind].price <= STANDARD_STARTING_MONEY);
  const ballpark = sum(TIER_PRICES) + sum(PLOT_PRICES) + sum(FACILITY_PRICES);
  return {
    id: 'money',
    title: 'Money and the economy',
    group: 'Basics',
    summary: 'Where money comes from and what it buys.',
    keywords: ['cash', 'income', 'earn', 'prices', 'cost', 'buy', 'economy', 'rich', 'scout', 'honest'],
    sections: [
      {
        title: 'Starting money',
        blocks: [
          table(
            ['Mode', 'Starts with'],
            GAME_MODES.map((mode) => [gameModeRules(mode).name, formatMoney(gameModeRules(mode).startingMoney)]),
          ),
          text('Your money shows at the top left of the screen. It is saved with your profile.'),
        ],
      },
      {
        title: 'Earning',
        blocks: [
          list(
            `Owning stores: each one sells off its walls on its own, faster when time is sped up, even while the game is closed (for up to ${duration(OFFLINE_CAP_SECONDS)}). The takings stay in the store's cash until you take the profits at its counter.`,
            `A store manager restocks for you from the store's cash and keeps ${percent(STORE_MANAGER.cut)} of what each sale makes over wholesale, so a managed store earns less than one you run yourself.`,
            `Delivering pizzas for Misters Pizza: no money needed to start, paid per delivery (more if you get there quickly).`,
            `Scouted games: a scout watching your practice or training may book you to play one game for their team, paying ${formatMoney(SCOUT_PAY[0] ?? 0)} at level 1 up to ${formatMoney(SCOUT_PAY[SCOUT_PAY.length - 1] ?? 0)} at level ${SCOUT_PAY.length}, more on good form, once the game is played to the end (see Scouts and your schedule).`,
            `Season games at your own ballpark: each win pays ${formatMoney(SEASON_WIN_PRIZES.sandlot)} at the Sandlot up to ${formatMoney(SEASON_WIN_PRIZES.spaceLeagues)} in the Space Leagues, and a championship ${formatMoney(CHAMPIONSHIP_PRIZES.sandlot)} up to ${formatMoney(CHAMPIONSHIP_PRIZES.spaceLeagues)} more. A game simulated, missed or left early pays ${percent(SIMULATED_PRIZE_SHARE)} of that (see Seasons and championships).`,
            'Concession stands in the Major and Space Leagues parks: they come with the park, sell to the crowd at season, playoff and scouted games only, more for a team with momentum, and hold their takings until you take them at any counter.',
            'Selling a store back refunds everything you spent on it, plus the cash it holds.',
            `Crime: the Sketchy Shop pays ${percent(SKETCHY_SHOP.itemShare)} of the shelf price for shoplifted items and ${percent(SKETCHY_SHOP.carShare)} of a stolen car's value, but the police come for you.`,
          ),
          text('Practice, the practice game and training pay nothing themselves, but a good rep can bring a scout.'),
        ],
      },
      {
        title: 'Spending',
        blocks: [
          table(
            ['What', 'Cost'],
            [
              ['Practice time at the ballpark', `${formatMoney(PRACTICE_PRICE)} for ${PRACTICE_MINUTES} min`],
              ['The ballpark', formatMoney(BALLPARK_PRICE)],
              ['Every ballpark tier, plot and facility', formatMoney(ballpark)],
              ['Every concession stand upgrade, per stand', formatMoney(CONCESSION_LEVELS.price.reduce((total, price) => total + price, 0))],
              ['The super car', formatMoney(SPECIAL_CAR_PRICES.superCar)],
              ['A gun from the Sketchy Shop', formatMoney(SKETCHY_SHOP.gunPrice)],
              ...stores.map((kind) => [STORE_KIND_NAMES[kind], formatMoney(STORE_ECONOMY[kind].price)]),
            ],
          ),
          text('Other costs: homes and their upgrades, concession stand menu kit, dealership cars, wall items, restocks, store managers, marketing, repairs, car customization, barbershop changes, city gym and batting cage sessions, and bail after an arrest, a share of the money in hand that never counts store cash. Each has its own article.'),
        ],
      },
      {
        title: 'Getting started in Standard',
        blocks: [
          text(
            affordable.length > 0
              ? `${formatMoney(STANDARD_STARTING_MONEY)} buys ${affordable.map((kind) => `the ${STORE_KIND_NAMES[kind].toLowerCase()} (${formatMoney(STORE_ECONOMY[kind].price)})`).join(' or ')}, with a little left over for restocking. Deliver pizzas while it sells, then buy the next store up.`
              : `${formatMoney(STANDARD_STARTING_MONEY)} does not buy a store yet, so start with the pizza delivery job.`,
          ),
          text(`A delivery pays from ${formatMoney(PIZZA_JOB.base)} plus a share of the route's length and turns, and owning Misters Pizza adds ${formatMoney(PIZZA_JOB.ownerBonus)} to every one.`),
        ],
      },
    ],
    related: ['owning-stores', 'pizza', 'ballpark', 'concessions', 'game-modes'],
  };
}
