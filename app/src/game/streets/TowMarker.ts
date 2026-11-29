/** A tow truck as the minimap draws it. */
export interface TowMarker {
  x: number;
  z: number;
  /** Off to a wreck or carrying one, as opposed to passing through or knocked out. */
  working: boolean;
  running: boolean;
}
