import type * as THREE from 'three';
import type { ThrowIntent } from './ThrowIntent.js';

/** What whoever drives a fielder, the player or a bot, wants this frame. */
export interface FielderIntent {
  /** Field-space direction on the ground as (x, z), length 0 to 1. */
  move: THREE.Vector2;
  sprint: boolean;
  /** Starts a dive along the move direction, or the facing direction when standing still. */
  dive: boolean;
  /** Throws the ball, when this fielder has it. */
  throw: ThrowIntent | null;
}
