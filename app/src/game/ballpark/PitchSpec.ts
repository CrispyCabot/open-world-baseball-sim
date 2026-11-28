import type * as THREE from 'three';

export type PitchKind = 'fastball' | 'sinker' | 'curveball' | 'slider' | 'changeup';

/** How one kind of pitch flies: its speed against the pitcher's fastball and its spin. */
export interface PitchSpec {
  name: string;
  speedFactor: number;
  rpm: number;
  /** Unit spin axis for a pitch thrown toward -Z by a right-handed pitcher. */
  axis: THREE.Vector3;
}
