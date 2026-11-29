/** The season game you play next, as the Team screen and the board name it. */
export interface NextGameView {
  /** "Game 3 of 6" or "Playoff". */
  title: string;
  opponent: string;
  /** The opponent's average level. */
  opponentLevel: number;
  /** True once Play was pressed: the game starts when you walk into the ballpark. */
  queued: boolean;
}
