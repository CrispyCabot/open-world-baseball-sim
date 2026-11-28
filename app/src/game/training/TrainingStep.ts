import type * as THREE from 'three';
import type { CameraView } from '../CameraView.js';

/** What training decided this frame. */
export interface TrainingStep {
  prompt: string;
  /** True when this frame's interact press was used. */
  used: boolean;
  /** Where the body is while at a station, in world space; null once off it. */
  body: { position: THREE.Vector3; heading: number } | null;
  view: CameraView | null;
}
