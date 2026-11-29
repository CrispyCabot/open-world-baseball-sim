import type * as THREE from 'three';
import type { Area } from './Area.js';
import type { GarageOutline } from './garages/GarageOutline.js';

/** What a map of the city is drawn from: the footprints of its buildings, its parking garages and the lots the ballpark has grown over. */
export interface CityLayout {
  buildings: readonly THREE.Box3[];
  lots: readonly Area[];
  /** The parking garages, drawn as open decks rather than solid blocks. */
  garages: readonly GarageOutline[];
  /** Bumps whenever either changes. */
  revision: number;
}
