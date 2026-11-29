import type { GamePosition } from './GamePosition.js';

export const GAME_POSITIONS: readonly GamePosition[] = ['pitcher', 'catcher', 'firstBase', 'secondBase', 'thirdBase', 'shortstop', 'leftField', 'centerField', 'rightField'];

/** The positions the player can pick on the board, by key from 1; a bot always catches. */
export const PLAYABLE: readonly GamePosition[] = ['pitcher', 'firstBase', 'secondBase', 'thirdBase', 'shortstop', 'leftField', 'centerField', 'rightField'];

/** Both teams bat in this order by position, so the player bats in their position's slot. */
export const BATTING_ORDER: readonly GamePosition[] = ['centerField', 'shortstop', 'rightField', 'firstBase', 'thirdBase', 'leftField', 'secondBase', 'catcher', 'pitcher'];

export const SHORT_NAMES: Record<GamePosition, string> = {
  pitcher: 'P',
  catcher: 'C',
  firstBase: '1B',
  secondBase: '2B',
  thirdBase: '3B',
  shortstop: 'SS',
  leftField: 'LF',
  centerField: 'CF',
  rightField: 'RF',
};

export const POSITION_NAMES: Record<GamePosition, string> = {
  pitcher: 'Pitcher',
  catcher: 'Catcher',
  firstBase: 'First base',
  secondBase: 'Second base',
  thirdBase: 'Third base',
  shortstop: 'Shortstop',
  leftField: 'Left field',
  centerField: 'Center field',
  rightField: 'Right field',
};

/** Who made a play, as the call names them. */
export const FIELDER_NAMES: Record<GamePosition, string> = {
  pitcher: 'the pitcher',
  catcher: 'the catcher',
  firstBase: 'first',
  secondBase: 'second',
  thirdBase: 'third',
  shortstop: 'short',
  leftField: 'left',
  centerField: 'center',
  rightField: 'right',
};

export function isGamePosition(id: string | null | undefined): id is GamePosition {
  return GAME_POSITIONS.includes(id as GamePosition);
}
