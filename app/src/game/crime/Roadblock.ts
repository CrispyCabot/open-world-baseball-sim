import type { GroundPoint } from '../navigation/GroundPoint.js';
import type { Officer } from './Officer.js';
import { SpikeStrip } from './SpikeStrip.js';

/** Metres before the crossing that the cruisers stand, and how far in front of them the spikes lie. */
const SET_BACK = 12;
const SPIKES_AHEAD = 7;
const CAR_APART = 2.6;
const ANGLE = 0.35;
const STRIP_WIDTH = 13;

/** Where a roadblock's pieces go on the road into `to` from `from`: two cruisers angled across it, their officers behind, spikes in front. */
export function roadblockLayout(from: GroundPoint, to: GroundPoint) {
  const length = Math.hypot(to.x - from.x, to.z - from.z) || 1;
  const dx = (to.x - from.x) / length;
  const dz = (to.z - from.z) / length;
  const road = Math.atan2(dx, dz);
  const x = to.x - dx * SET_BACK;
  const z = to.z - dz * SET_BACK;
  const cars = [1, -1].map((side) => ({ x: x + dz * CAR_APART * side, z: z - dx * CAR_APART * side, heading: road + side * (Math.PI / 2 - ANGLE) }));
  const posts = [1, -1].map((side) => ({ x: x + dx * 3 + dz * CAR_APART * side, z: z + dz * 3 - dx * CAR_APART * side }));
  return { x, z, road, cars, posts, strip: { x: x - dx * SPIKES_AHEAD, z: z - dz * SPIKES_AHEAD } };
}

/** Two police cars parked across a road ahead of the player, with officers standing guard and a spike strip in front. */
export class Roadblock {
  readonly strip: SpikeStrip;
  /** Seconds since it went up. */
  age = 0;
  /** True once the player came close; they are let go to chase when the player gets past. */
  engaged = false;

  constructor(
    readonly x: number,
    readonly z: number,
    road: number,
    strip: GroundPoint,
    readonly officers: Officer[],
  ) {
    this.strip = new SpikeStrip(strip.x, strip.z, road, STRIP_WIDTH);
  }
}
