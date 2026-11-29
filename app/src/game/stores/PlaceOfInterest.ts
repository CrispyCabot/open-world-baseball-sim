import type { StoreKind } from '@owbs/shared';

/** A store front for a map to list: what it is, where it sits in its building and whether the player owns it. */
export interface PlaceOfInterest {
  id: string;
  kind: StoreKind;
  name: string;
  building: string;
  floor: number;
  x: number;
  z: number;
  owned: boolean;
}
