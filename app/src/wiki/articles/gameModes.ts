import { GAME_MODES, SPECIAL_CAR_PRICES, formatMoney, gameModeRules, type GameModeRules } from '@owbs/shared';
import { list, table, text } from '../blocks.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

const RULE_ROWS: [string, (rules: GameModeRules) => string][] = [
  ['Starting money', (rules) => formatMoney(rules.startingMoney)],
  ['Set stats from the pause menu', (rules) => yesNo(rules.canEditStats)],
  ['Special cars drivable from the start', (rules) => (rules.specialCarsUnlocked ? 'Yes, and free at the dealership' : `No, the super car costs ${formatMoney(SPECIAL_CAR_PRICES.superCar)}`)],
  ['Sandbox tab in the pause menu', (rules) => yesNo(rules.sandboxSettings)],
  ['Day and night can be stopped', (rules) => yesNo(rules.canStopClock)],
  ['Ballpark upgrades need the tier\'s championship', (rules) => yesNo(rules.upgradeNeedsChampionship)],
];

export function gameModesArticle({ mode }: WikiContext): WikiArticle {
  const current = gameModeRules(mode);
  return {
    id: 'game-modes',
    title: 'Game modes',
    group: 'Basics',
    summary: 'Standard and Sandbox, and what each one changes.',
    keywords: ['sandbox', 'standard', 'mode', 'new game', 'cheats', 'sliders'],
    sections: [
      {
        title: 'Picking a mode',
        blocks: [
          text(`Every game is ${GAME_MODES.map((option) => gameModeRules(option).name).join(' or ')}. You pick when a fresh game starts (Play before any game, or New game on Home), and the mode stays with that game and its save for good. This game is ${current.name}.`),
          ...GAME_MODES.map((option) => text(`${gameModeRules(option).name}: ${gameModeRules(option).blurb}`)),
        ],
      },
      {
        title: 'Side by side',
        blocks: [table(['Rule', ...GAME_MODES.map((option) => gameModeRules(option).name)], RULE_ROWS.map(([label, read]) => [label, ...GAME_MODES.map((option) => read(gameModeRules(option)))]))],
      },
      {
        title: 'The Sandbox tab',
        blocks: [
          text('Sandbox games get an extra pause menu tab with:'),
          list('A slider for each player stat, with a reset to the starting value.', 'The Automatic day and night switch, which stops or starts the clock.', 'The Time accelerator, which runs the game clock faster without speeding up anything else.', 'Buy all plots, which buys every ballpark plot still for sale at once, at full price, once you own the ballpark.', 'Team momentum, a slider and presets from ice cold to on fire that set how full the stands get and how fans spend at the concession stands.'),
        ],
      },
      {
        title: 'Saves and modes',
        blocks: [
          text('A profile holds one mode. Saving over a profile is only offered for profiles of the same mode, and New game never overwrites the profile in use: it starts unsaved until you save it. Saves from before game modes existed load as Sandbox.'),
        ],
      },
    ],
    related: ['money', 'stats', 'seasons', 'day-night', 'saving'],
  };
}
