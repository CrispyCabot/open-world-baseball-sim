import type { BuildingFrame } from './BuildingFrame.js';
import type { BuildingRecord } from './BuildingRecord.js';
import type { FloorPlan } from './FloorPlan.js';
import type { StoreFrontPlan } from './StoreFrontPlan.js';

/** Everything inside an enterable building, worked out from its record alone so it is the same on every load. */
export interface BuildingPlan {
  record: BuildingRecord;
  frame: BuildingFrame;
  name: string;
  door: { width: number; height: number };
  floors: FloorPlan[];
  /** The dealership's one store, filling the whole ground floor; its slots are car bays. */
  showroom: StoreFrontPlan | null;
  /** Where a bought car waits, facing the door. */
  bay: { s: number; v: number; heading: number } | null;
  /** The dealership's main display by the door: a spotlit turntable for the special car. */
  display: { s: number; v: number; radius: number } | null;
}
