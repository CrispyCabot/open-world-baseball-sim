import type * as THREE from 'three';
import type { Area } from './Area.js';

/** What a map of the city is drawn from: the footprints of its buildings and the lots the ballpark has grown over. */
export interface CityLayout {
  buildings: readonly THREE.Box3[];
  lots: readonly Area[];
  /** Bumps whenever either changes. */
  revision: number;
}
