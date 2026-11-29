import type * as THREE from 'three';

/** Where a body on foot is in a jump or a dive, timed on whatever clock its owner keeps. */
export interface LeapState {
  /** Clock when a dive started, until the body is back up. */
  diveAt: number | null;
  /** Ground direction (x, z) and speed of the dive. */
  diveDirection: THREE.Vector2;
  diveSpeed: number;
  /** Clock when a jump left the ground, until it lands. */
  jumpAt: number | null;
  /** Upward speed at take-off; a fielder's foot planted on the outfield wall springs higher. */
  jumpLift: number;
  /** Clock from which the body can move and act again. */
  readyAt: number;
}
