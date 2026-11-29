import {
  CONCESSION_ITEMS,
  CONCESSION_LEVELS,
  CONCESSION_MENU,
  CONCESSION_STARTER,
  CONCESSION_TIER_MARKUP,
  CONCESSIONS,
  GAME_ATTENDANCE,
  MOMENTUM_EFFECTS,
  TIER_NAMES,
  formatMoney,
  momentumName,
  type StadiumTier,
} from '@owbs/shared';
import { MAX_FANS } from '../../game/ballpark/crowd/Crowd.js';
import { TIER_LOOKS } from '../../game/ballpark/management/tiers.js';
import { list, table, text } from '../blocks.js';
import { keyFor, percent, times } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function concessionsArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  const tiers = (Object.keys(TIER_LOOKS) as StadiumTier[]).filter((tier) => TIER_LOOKS[tier].pieces.some((piece) => piece.kind === 'stall'));
  const stalls = (tier: StadiumTier) => TIER_LOOKS[tier].pieces.filter((piece) => piece.kind === 'stall').length;
  const extras = CONCESSION_ITEMS.filter((item) => !CONCESSION_MENU[item].signature && CONCESSION_MENU[item].addCost > 0);
  return {
    id: 'concessions',
    title: 'Concession stands',
    group: 'Ballpark',
    summary: 'Running the food stands in the big parks: prices, menus, upgrades and game day crowds.',
    keywords: ['concessions', 'stands', 'food', 'hot dog', 'menu', 'prices', 'vendor', 'crowd', 'fans', 'takings', 'elasticity', 'momentum', 'attendance'],
    sections: [
      {
        title: 'Where they are',
        blocks: [
          text(
            `The ${tiers.map((tier) => `${TIER_NAMES[tier]} park (${stalls(tier)} stands)`).join(' and the ')} have concession stands on the concourse down both lines and in the food courts by the outfield corners. They come with the park and are yours to run. Walk up to a counter and press ${use} to open its screen.`,
          ),
          text('When the park grows, every stand keeps its level and its cash. A food court stand that takes a new sign swaps its signature dish for the new one.'),
        ],
      },
      {
        title: 'How they sell',
        blocks: [
          text(
            `Stands only sell while a season, playoff or scouted game is on at the ballpark. Practice games, simulated games and the time between games sell nothing, and nothing sells while the game is closed. During a game they sell on game time, like the city's stores, so the time accelerator speeds them up. Every fan in the stands buys about ${CONCESSIONS.appetite * 60} items an hour at steady momentum, spread over all the stands, so a full house brings far more trade than the counter can serve.`,
          ),
          list(
            `A counter serves only so many a minute (${CONCESSION_LEVELS.service.join(', ')} by level), so a queue builds at games.`,
            `Fans expect each item's base price ${times(CONCESSIONS.gameMarkup)}, more at an upgraded stand (${CONCESSION_LEVELS.quality.map(times).join(', ')}), ${times(CONCESSION_TIER_MARKUP.spaceLeagues ?? 1)} in the Space Leagues and more again for a hot team (see Momentum below).`,
            `Under that price more fans buy, ${percent(1 + CONCESSIONS.bargain / 2)} of the usual at half price. Over it, fewer buy: at twice the price only about ${percent(Math.exp(-CONCESSIONS.elasticity))} as many.`,
            'With a queue you can charge more without selling less, until the queue is gone. Each item shows how many fans want it a minute at its price.',
            `Food and cups cost ${percent(CONCESSIONS.foodCost)} of each item's base price, paid out of every sale. The rest waits in the stand's cash until you take it; any stand can take the cash of every stand at once.`,
          ),
        ],
      },
      {
        title: 'Momentum',
        blocks: [
          text(
            "Your team's momentum, from -100 to 100, decides how full the stands are and how freely the fans spend. A winning team packs the park, sells more and can charge more; a losing team plays to empty seats and fans who balk at high prices. It shows on the Team tab and on every stand's screen, and Sandbox can set it.",
          ),
          table(
            ['Momentum', 'Season game seats', 'Playoff seats', 'Practice game seats', 'Each fan buys', 'Prices fans accept'],
            ([-100, 0, 100] as const).map((value, n) => [
              `${momentumName(value)} (${value > 0 ? '+' : ''}${value})`,
              percent(GAME_ATTENDANCE.season[n] ?? 0),
              percent(GAME_ATTENDANCE.playoff[n] ?? 0),
              percent(GAME_ATTENDANCE.practice[n] ?? 0),
              times(MOMENTUM_EFFECTS.appetite[n] ?? 1),
              times(MOMENTUM_EFFECTS.price[n] ?? 1),
            ]),
          ),
          text(`Between those the numbers move in a straight line. A scouted game draws ${percent(GAME_ATTENDANCE.scouted[1])} of the seats whatever the momentum, since its fans come for the scout's team. See Seasons and championships for how wins, losses, the playoff and the championship move momentum.`),
        ],
      },
      {
        title: 'Game day crowds',
        blocks: [
          text(
            `Fans fill the stands whenever a game is on, as many as the team's momentum draws, and cheer and raise their arms on hits and runs. A practice game draws a smaller crowd that buys nothing. Up to ${MAX_FANS.toLocaleString('en-US')} are drawn at once, enough for every seat in the biggest park.`,
          ),
        ],
      },
      {
        title: 'Menus',
        blocks: [
          text(`Every stand starts with its signature dish, the one on its sign, which never comes off, and ${CONCESSION_MENU[CONCESSION_STARTER].name.toLowerCase()}. Adding an item pays for its kit once; taking one off refunds nothing.`),
          table(
            ['Item', 'Base price', 'Kit', 'Needs'],
            extras.map((item) => {
              const entry = CONCESSION_MENU[item];
              const needs = [entry.level > 0 ? `${CONCESSION_LEVELS.names[entry.level]} stand` : '', entry.tier !== 'majorLeagues' ? TIER_NAMES[entry.tier] : ''].filter(Boolean).join(', ');
              return [entry.name, formatMoney(entry.price), formatMoney(entry.addCost), needs || 'Any stand'];
            }),
          ),
        ],
      },
      {
        title: 'Upgrades',
        blocks: [
          table(
            ['Level', 'Cost', 'Serves a minute', 'Menu items', 'Prices fans accept'],
            CONCESSION_LEVELS.names.map((name, n) => [
              name,
              n === 0 ? 'Comes with the park' : formatMoney(CONCESSION_LEVELS.price[n] ?? 0),
              CONCESSION_LEVELS.service[n] ?? 0,
              CONCESSION_LEVELS.slots[n] ?? 0,
              times(CONCESSION_LEVELS.quality[n] ?? 1),
            ]),
          ),
          text("Upgrades and kit are paid from the stand's cash first, then your money. More vendors work the counter as it levels up, and each level dresses the stand up: a menu board and till, then a drinks cooler, pendant lamps and lit trim, then a lit sign frame and a warmer cabinet."),
        ],
      },
    ],
    related: ['seasons', 'management', 'practice-game', 'money', 'owning-stores'],
  };
}
