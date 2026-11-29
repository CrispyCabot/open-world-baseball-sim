import type { PlayerStats, Stat } from '@owbs/shared';

export interface StatsPanelProps {
  stats: PlayerStats;
  thievingXp: number;
  /** True for the Sandbox tab's stat editor; otherwise the values are shown, not set. */
  editable: boolean;
  /** Says how stats change in this game, above the list. */
  hint: string;
  onChange: (stat: Stat, value: number) => void;
  onThievingChange: (level: number) => void;
}
