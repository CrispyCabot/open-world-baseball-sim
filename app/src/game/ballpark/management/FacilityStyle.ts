/** How each buyable facility is dressed at a tier, so it blends in with that tier's stadium. */
export interface FacilityStyle {
  towerHeight: number;
  tower: string;
  wall: string;
  roof: string;
  trim: string;
  glass: string;
  net: string;
  frame: string;
  turf: string;
  glow: string | null;
  /** Wording on the facility signs. */
  font: string;
}
