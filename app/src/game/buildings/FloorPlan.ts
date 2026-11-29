import type { LocalRect } from './LocalRect.js';
import type { StoreFrontPlan } from './StoreFrontPlan.js';

/** One floor of an enterable building, in the building's frame. */
export interface FloorPlan {
  floor: number;
  /** World y of the floor's surface. */
  y: number;
  corridor: { s0: number; s1: number };
  elevator: LocalRect;
  /** Where to stand to call the elevator. */
  call: { s: number; v: number };
  stores: StoreFrontPlan[];
  /** Set when the floor is a special room: the mechanic's garage, the gym or the batting cages. */
  hall: 'mechanic' | 'gym' | 'cages' | null;
  /** A floor that is one big garage (the mechanic's ground floor), with the bay a car drives into, facing the door. */
  garage: { s: number; v: number; heading: number } | null;
}
