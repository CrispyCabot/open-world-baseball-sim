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
  gameOn: boolean;
  menu: ConcessionMenuRow[];
  slots: number;
  options: ConcessionOption[];
  books: ConcessionBooks;
  /** Cash waiting at every stand in the park, this one included. */
  parkCash: number;
  stands: number;
}
