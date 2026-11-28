import type { PlayerStats, Stat } from '@owbs/shared';

export interface StatsPanelProps {
  stats: PlayerStats;
  onChange: (stat: Stat, value: number) => void;
}
