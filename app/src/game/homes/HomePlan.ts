import type { HomeLocation } from '@owbs/shared';
import type { BuildingPlan } from '../buildings/BuildingPlan.js';
import type { LocalRect } from '../buildings/LocalRect.js';
import type { SlotPlan } from '../buildings/SlotPlan.js';

/** A building that can be bought as a home: a garage on the ground floor and a living room above, reached by the elevator. */
export interface HomePlan {
  id: string;
  address: string;
  location: HomeLocation;
  price: number;
  /** Floor 0 is the garage, floor 1 the living room; the door is the garage door. */
  plan: BuildingPlan;
  /** Every parking spot the garage could mark, front row first; a tier marks the first few. */
  spots: SlotPlan[];
  garage: LocalRect;
  living: LocalRect;
  /** The ceiling of each floor, lower than a full storey in a low building. */
  ceilings: [number, number];
  /** The keypad outside, beside the garage door, where the home is bought and upgraded. */
  panel: { s: number; v: number };
}
