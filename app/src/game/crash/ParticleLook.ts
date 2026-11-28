import type * as THREE from 'three';

/** How one kind of particle looks and moves over its life; ranges are picked from at random per particle. */
export interface ParticleLook {
  /** Drawn additively, as light: fire and sparks rather than smoke. */
  glow: boolean;
  life: readonly [number, number];
  size: readonly [number, number];
  /** End size as a multiple of the start size. */
  grow: number;
  start: THREE.Color;
  end: THREE.Color;
  alpha: number;
  /** Fraction of velocity lost per second. */
  drag: number;
  /** Upward acceleration: positive floats like smoke, negative falls like a spark. */
  lift: number;
}
