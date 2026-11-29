/** What a game mode allows; features read these rather than checking the mode itself. */
export interface GameModeRules {
  name: string;
  /** One line for the mode picker. */
  blurb: string;
  startingMoney: number;
  /** Stats can be set straight from the pause menu, not only raised by training. */
  canEditStats: boolean;
  /** Special cars such as the super car can be driven from the start, without buying them. */
  specialCarsUnlocked: boolean;
  /** The pause menu shows a Sandbox tab of settings that bend the game, such as the stat editor. */
  sandboxSettings: boolean;
  /** The automatic day and night cycle can be switched off; otherwise the clock always runs. */
  canStopClock: boolean;
  /** The next ballpark tier can be bought only once the team has won the current tier's championship. */
  upgradeNeedsChampionship: boolean;
}
