import type { PlayerStats, Stat } from '@owbs/shared';
import type { PlotSale } from '../game/ballpark/management/PlotSale.js';
import type { GameClock } from '../game/time/GameClock.js';

export interface SandboxPanelProps {
  stats: PlayerStats;
  thievingXp: number;
  onStatChange: (stat: Stat, value: number) => void;
  onThievingChange: (level: number) => void;
  clock: GameClock;
  onAutomaticTimeChange: (automatic: boolean) => boolean;
  plotSale: () => PlotSale;
  onBuyAllPlots: () => string;
  momentum: () => number | null;
  onMomentumChange: (momentum: number) => string;
}
