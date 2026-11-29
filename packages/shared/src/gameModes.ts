import type { GameModeRules } from './GameModeRules.js';
import { SANDBOX_STARTING_MONEY, STANDARD_STARTING_MONEY, formatMoney } from './economy.js';

/** Chosen when a new game starts and fixed for that save from then on. */
export const GAME_MODES = ['sandbox', 'standard'] as const;
export type GameMode = (typeof GAME_MODES)[number];

/** Saves from before game modes existed were played this way. */
export const DEFAULT_GAME_MODE: GameMode = 'sandbox';

const RULES: Record<GameMode, GameModeRules> = {
  sandbox: {
    name: 'Sandbox',
    blurb: `Start with ${formatMoney(SANDBOX_STARTING_MONEY)}, set your stats in the pause menu's Sandbox tab and drive the super car straight away.`,
    startingMoney: SANDBOX_STARTING_MONEY,
    canEditStats: true,
    specialCarsUnlocked: true,
    sandboxSettings: true,
    canStopClock: true,
  },
  standard: {
    name: 'Standard',
    blurb: `Start with ${formatMoney(STANDARD_STARTING_MONEY)} and earn the rest, raise your stats by training, and buy the super car to drive it.`,
    startingMoney: STANDARD_STARTING_MONEY,
    canEditStats: false,
    specialCarsUnlocked: false,
    sandboxSettings: false,
    canStopClock: false,
  },
};

export function gameModeRules(mode: GameMode): Readonly<GameModeRules> {
  return RULES[mode];
}
