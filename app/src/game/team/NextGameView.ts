/** The season game you play next, as the Team screen and the board name it. */
export interface NextGameView {
  /** "Game 3 of 6" or "Playoff". */
  title: string;
  opponent: string;
  /** The opponent's average level. */
  opponentLevel: number;
  /** True once Play was pressed: the game starts when you walk into the ballpark. */
  queued: boolean;
  /** When it is booked, as "today at 7:00 PM", or "not booked yet". */
  when: string;
  /** True from its start time until it is missed: only then can it be played or simulated. */
  due: boolean;
  /** What it pays, played to the end and simulated. */
  stakes: string;
}
