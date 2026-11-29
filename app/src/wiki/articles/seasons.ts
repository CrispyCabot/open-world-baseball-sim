import {
  CHAMPIONSHIP_PRIZES,
  MAX_MOMENTUM,
  MIN_MOMENTUM,
  MOMENTUM,
  MOMENTUM_NAMES,
  OPPONENT_LEVELS,
  SEASON_INNINGS,
  SEASON_LAST_INNING,
  SEASON_MEETINGS,
  SEASON_TEAMS,
  SEASON_WIN_PRIZES,
  SIMULATED_PRIZE_SHARE,
  SCHEDULE,
  SEASON_HOURS,
  STADIUM_TIERS,
  TIER_NAMES,
  formatMoney,
  gameModeRules,
  seasonPrize,
} from '@owbs/shared';
import { formatTime } from '../../game/time/formatTime.js';
import { list, table, text } from '../blocks.js';
import { percent } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function seasonsArticle({ mode }: WikiContext): WikiArticle {
  const bots = SEASON_TEAMS - 1;
  const yourGames = bots * SEASON_MEETINGS;
  const gated = gameModeRules(mode).upgradeNeedsChampionship;
  const top = STADIUM_TIERS[STADIUM_TIERS.length - 1] ?? 'spaceLeagues';
  return {
    id: 'seasons',
    title: 'Seasons and championships',
    group: 'Ballpark',
    summary: `A ${SEASON_TEAMS} team league at your ballpark: ${yourGames} games, a playoff and a championship for each tier.`,
    keywords: ['season', 'schedule', 'standings', 'playoff', 'championship', 'champion', 'league', 'tiebreak', 'run differential', 'coin flip', 'simulate', 'extra innings', 'space league', 'prize', 'momentum', 'streak', 'hot', 'cold'],
    sections: [
      {
        title: 'The league',
        blocks: [
          text(`Start a season on the Team tab. Your team plays ${bots} bot teams from the ballpark's tier, and every team meets each of the others ${SEASON_MEETINGS} times: ${yourGames} games for each team, ${(SEASON_TEAMS * yourGames) / 2} in all. Every game is at your ballpark, so your team is always the home team and bats last. The bots' games against each other are simulated as the season goes.`),
          text('Once every regular season game is played, the two best records meet in one playoff game, and its winner is the tier\'s champion. A tie on record goes to run differential (runs scored less runs allowed), and if that is level too, to a coin flipped when the season began.'),
        ],
      },
      {
        title: 'Playing a game',
        blocks: [
          list(
            `Season games are ${SEASON_INNINGS} innings. A game level after ${SEASON_INNINGS} goes to extra innings, up to the ${SEASON_LAST_INNING}th; still level then, it is a tie. The playoff can go on to the ${SEASON_LAST_INNING * 2}th, and the coin settles it only if it is level even then.`,
            `Your team plays at most one game a day. Each game is booked on your schedule as soon as the one before it is played, for the next day, or about one time in ${Math.round(1 / SCHEDULE.restChance)} the day after that, leaving a rest day with no season game. The first game of a season can be today, at least ${SCHEDULE.seasonLead} game hour away (see Scouts and your schedule). Play and Simulate open only at its start time, on the Team tab and at the board alike. Walking onto the field once it is open brings up the Team screen to play or simulate it.`,
            'Play from the Team tab: pick your position and press Play, then walk into the ballpark and the game starts. At the board, the Season game option (7) shows the next game and its time, and once it is open starts it straight away when you pick a position.',
            `Without lights the game is at ${formatTime(SEASON_HOURS.day * 3600)}. Once the ballpark has its lights it is a night game at ${formatTime(SEASON_HOURS.night * 3600)}, with about one in ${Math.round(1 / SCHEDULE.dayGameChance)} a day game at ${formatTime(SEASON_HOURS.dayGame * 3600)}. When a scouted game holds that time, it takes the nearest free start that day.`,
            `Leave an open game unstarted for ${SCHEDULE.window} game hours and it is missed: it is simulated, so the momentum and the championship still count, and it pays the simulated share of its prize.`,
            'The Play entire game switch works as in the practice game: on, every pitch is live; off, everything is simulated except the plays you are in.',
            'Simulate plays the whole game in the background without you. Ending a game you are in at the board (8) simulates the rest of it from where it stands, so a season game always gets a result, and it pays as a simulated game.',
            'Results are saved with the season. A game still in progress when you save is played again from the start after loading.',
          ),
        ],
      },
      {
        title: 'Opponents and prizes',
        blocks: [
          text('The bot teams get stronger with each ballpark tier, so to keep winning you need a better team and better stats of your own. Each bot player is within a level of their team\'s level. Every win of yours pays the tier\'s win prize, and winning the championship pays its championship prize on top.'),
          text(
            `A win pays in full only when you play the game to the end. A game you simulate, miss or leave before the end pays ${percent(SIMULATED_PRIZE_SHARE)} of its prizes; its result, the momentum and the championship count all the same. A played win is worth about what a scout pays a player at the tier's middle bot level (see Scouts and your schedule).`,
          ),
          table(
            ['Tier', 'Bot team levels', 'Each win', 'Simulated win', 'Championship', 'Simulated championship'],
            STADIUM_TIERS.map((tier) => [
              TIER_NAMES[tier],
              OPPONENT_LEVELS[tier].join(', '),
              formatMoney(SEASON_WIN_PRIZES[tier]),
              formatMoney(seasonPrize(SEASON_WIN_PRIZES[tier], false)),
              formatMoney(CHAMPIONSHIP_PRIZES[tier]),
              formatMoney(seasonPrize(CHAMPIONSHIP_PRIZES[tier], false)),
            ]),
          ),
          text(`The ${TIER_NAMES[top]} championship is the top of the game.`),
        ],
      },
      {
        title: 'Momentum',
        blocks: [
          text(
            `Your team carries a momentum from ${MIN_MOMENTUM} to ${MAX_MOMENTUM}, starting steady at 0. It fills or empties the stands and sets how much fans spend at the concession stands (see Concession stands). The Team tab shows it.`,
          ),
          list(
            `After each of your games, ${percent(MOMENTUM.keep)} of the team's form stays and the result adds to it: ${MOMENTUM.swing} for a win, -${MOMENTUM.swing} for a loss, nothing for a tie. Recent games count most, and winning or losing every game settles it at the top or the bottom. Simulated games count too.`,
            `Making the playoff adds ${MOMENTUM.playoffBoost}.`,
            `Winning the championship adds ${MOMENTUM.championshipBoost} to the form and ${MOMENTUM.championshipGlow} of lasting lift, up to ${MOMENTUM.maxGlow} in all, that results never wear away.`,
            `Starting a new season keeps ${percent(MOMENTUM.seasonForm)} of the form and ${percent(MOMENTUM.seasonGlow)} of the championship lift, so a hot or cold run cools off and a title's lift fades over a few seasons.`,
          ),
          table(
            ['Momentum', 'Name'],
            MOMENTUM_NAMES.map(([from, name], index) => {
              const to = index === 0 ? MAX_MOMENTUM : (MOMENTUM_NAMES[index - 1]?.[0] ?? MAX_MOMENTUM) - 1;
              return [`${from} to ${to}`, name];
            }),
          ),
        ],
      },
      {
        title: 'Championships and upgrades',
        blocks: [
          text(`In Standard, the ballpark can only be upgraded to the next tier once your team has won the current tier's championship. Championships are kept for good, so a lost season can simply be followed by another. In Sandbox, tiers can be bought whenever you like. This game is ${gated ? 'Standard: upgrades wait on the championship' : 'Sandbox: upgrades never wait on a championship'}.`),
        ],
      },
    ],
    related: ['team', 'scouts', 'concessions', 'practice-game', 'management', 'game-modes'],
  };
}
