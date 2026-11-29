/** Somewhere to be guided to: a waypoint placed on the map, a delivery address, a job's next stop. */
export interface Destination {
  x: number;
  z: number;
  label: string;
  /** Who set it, such as 'waypoint' or 'delivery', so a caller can tell its own destination from another. */
  source: string;
  /** Metres from the destination that count as arrived; defaults to a little on foot and more when driving. */
  radius?: number;
  /** Only arrive at the destination itself, not at the road point nearest it. */
  exact?: boolean;
}
