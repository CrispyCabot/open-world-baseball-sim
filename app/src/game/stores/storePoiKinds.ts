import type { StoreKind } from '@owbs/shared';
import type { PoiKind } from '../worldmap/poiKinds.js';

/** The city map's kind for each store kind. */
export const STORE_POI_KINDS: Record<StoreKind, PoiKind> = {
  glove: 'gloveStore',
  bat: 'batStore',
  grocery: 'groceryStore',
  jewelry: 'jewelryStore',
  car: 'carDealership',
  pizza: 'mistersPizza',
  mechanic: 'mechanic',
  barber: 'barbershop',
  gym: 'cityGym',
  cages: 'cityCages',
};
