import type { RosterPosition } from '@owbs/shared';
import type { GamePosition } from '../practiceGame/GamePosition.js';

/** Something done on the Team screen. */
export type TeamAction =
  | { kind: 'recruit'; position: RosterPosition; level: number }
  | { kind: 'train'; position: RosterPosition }
  | { kind: 'startSeason' }
  | { kind: 'play'; position: GamePosition }
  | { kind: 'simulate' }
  | { kind: 'entire'; entire: boolean };
