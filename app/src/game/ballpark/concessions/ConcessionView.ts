import type { ConcessionBooks } from './ConcessionBooks.js';
import type { ConcessionLevelRow } from './ConcessionLevelRow.js';
import type { ConcessionMenuRow } from './ConcessionMenuRow.js';
import type { ConcessionOption } from './ConcessionOption.js';

/** What the concession stand screen shows. */
export interface ConcessionView {
  title: string;
  where: string;
  money: number;
  level: number;
  levels: ConcessionLevelRow[];
  upgradePrice: number | null;
  /** Sales a 1x minute the counter can serve, and what fans want of it right now. */
  service: number;
  wanted: number;
  fans: number;
  /** True while a season or playoff game is on, the only time fans buy. */
  selling: boolean;
  /** The team's momentum, which sets how full the stands are, how much each fan buys and what they will pay. */
  momentum: number;
  menu: ConcessionMenuRow[];
  slots: number;
  options: ConcessionOption[];
  books: ConcessionBooks;
  /** Cash waiting at every stand in the park, this one included. */
  parkCash: number;
  stands: number;
}
