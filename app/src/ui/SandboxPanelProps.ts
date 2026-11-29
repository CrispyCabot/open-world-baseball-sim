import type { PlayerStats, Stat } from '@owbs/shared';

export interface SandboxPanelProps {
  stats: PlayerStats;
  onStatChange: (stat: Stat, value: number) => void;
}
