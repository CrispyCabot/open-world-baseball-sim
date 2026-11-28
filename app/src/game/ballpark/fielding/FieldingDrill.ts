import type * as THREE from 'three';
import type { BattedBall } from '../BattedBall.js';
import type { FieldPosition } from './FieldPosition.js';
import type { ZoneSpec } from './ZoneSpec.js';

/** One fielding practice: where the player fields, the bots round them and the batted ball for each attempt. */
export interface FieldingDrill {
  kind: 'groundBalls' | 'flyBalls';
  /** The ball, for prompts: "ground ball" or "fly ball". */
  ball: string;
  /** The position the player plays, which is also their fielder id, and the spot they start each attempt on. */
  position: FieldPosition;
  spot: THREE.Vector3;
  /** The positions bots play. */
  bots: readonly FieldPosition[];
  /** Attempt n's batted ball at a difficulty, struck from the pitch's spot on the contact plane. */
  hit(n: number, start: THREE.Vector3, difficulty: number): BattedBall;
  /** Attempt n's catch circle, or null when the ball is not one to catch on the fly. */
  zone(n: number, difficulty: number): ZoneSpec | null;
}
