import type * as THREE from 'three';
import type { BattedBall } from '../BattedBall.js';

/** One fielding practice: where the player fields and the batted ball for each attempt. */
export interface FieldingDrill {
  kind: 'groundBalls' | 'flyBalls';
  /** The ball, for prompts: "ground ball" or "fly ball". */
  ball: string;
  /** Field-space spot the player starts each attempt on, and the fielder id they play. */
  spot: THREE.Vector3;
  position: string;
  /** Attempt n's batted ball, struck from the pitch's spot on the contact plane. */
  hit(n: number, start: THREE.Vector3): BattedBall;
}
