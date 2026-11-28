import type { Boost } from './Boost.js';

/** Handling beyond the basics, for a vehicle that drives better than the rest. */
export interface Tuning {
  /** Braking in m/s^2; everything else brakes at 16. */
  brake: number;
  /** How fast the front wheels follow the steering, per second; everything else uses 3. */
  steerRate: number;
  /** 0 to 1: how hard traction and stability control pull the car straight after a slide or a hit. */
  stability: number;
  /** Sideways grip in m/s^2, which caps how fast it can turn at speed so it never snaps round. */
  cornering: number;
  boost: Boost;
}
