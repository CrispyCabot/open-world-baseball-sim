import type { PlayerStats, Stat } from '@owbs/shared';
import type { GameClock } from '../game/time/GameClock.js';

export interface SandboxPanelProps {
  stats: PlayerStats;
  onStatChange: (stat: Stat, value: number) => void;
  clock: GameClock;
  onAutomaticTimeChange: (automatic: boolean) => boolean;
}
