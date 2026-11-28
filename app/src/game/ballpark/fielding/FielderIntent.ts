import type * as THREE from 'three';
import type { ThrowIntent } from './ThrowIntent.js';

/** What whoever drives a fielder, the player or a bot, wants this frame. */
export interface FielderIntent {
  /** Field-space direction on the ground as (x, z), length 0 to 1. */
  move: THREE.Vector2;
  sprint: boolean;
  /** Starts a dive along the move direction, or the facing direction when standing still. */
  dive: boolean;
  /** Starts a jump straight up, keeping the speed already going; the glove reaches above the head while in the air. */
  jump: boolean;
  /** Throws the ball, when this fielder has it. */
  throw: ThrowIntent | null;
  /** A field-space point to turn toward while standing still, or null to keep facing as they are. */
  look: THREE.Vector3 | null;
  /** Plays the batted ball; false lets it go by, as a fielder covering a base does. */
  fieldBatted: boolean;
  /** Catches throws that come within reach. */
  takeThrows: boolean;
}
