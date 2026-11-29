import type { Area } from '../Area.js';

/** A tier's plots and the road between them and the park, all taken into the ballpark when the tier is bought. */
export interface TierExpansion {
  areas: Area[];
  /** City block tags whose buildings, trees and lamps are cleared. */
  blocks: string[];
}
