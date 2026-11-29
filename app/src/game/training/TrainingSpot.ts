import type * as THREE from 'three';
import type { CameraView } from '../CameraView.js';
import type { Station } from './stations.js';

/** One training station as its facility built it, all in field space. */
export interface TrainingSpot {
  station: Station;
  /** Where the body goes while training: the hips' end of the bench, the belt, the batter's spot by the plate. */
  position: THREE.Vector3;
  heading: number;
  /** Where the player stands to start it, and steps back to after. */
  exit: THREE.Vector3;
  /** The fixed camera while training. */
  view: CameraView;
  /** The bench's bar rest or the cage machine's mouth; the treadmill's is its belt. */
  prop: THREE.Vector3;
  /** The cage's plate, where pitches arrive; the same as position elsewhere. */
  target: THREE.Vector3;
  /** What a session costs, for stations in the city's gym and cages; the ballpark's are free. */
  fee?: number;
}
