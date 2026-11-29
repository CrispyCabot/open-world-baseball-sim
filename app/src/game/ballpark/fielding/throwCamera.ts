import * as THREE from 'three';
import type { CameraView } from '../../CameraView.js';
import { toWorld } from '../field.js';
import { releasePoint } from './throws.js';

const SIGHT = 18;
const SIGHT_BEHIND = 3.4;
const SIGHT_SIDE = 0.5;
const SIGHT_HEIGHT = 2.2;
const release = new THREE.Vector3();

/** The camera behind a thrower at `from` looking along the throw, and where the sight sits on it (set into `aimAt`, field space). */
export function throwCamera(from: THREE.Vector3, direction: THREE.Vector3, aimAt: THREE.Vector3): { view: CameraView; cameraYaw: number } {
  releasePoint(from, direction, release);
  aimAt.copy(release).addScaledVector(direction, SIGHT);
  const flat = Math.hypot(direction.x, direction.z) || 1;
  const forward = new THREE.Vector3(direction.x / flat, 0, direction.z / flat);
  const right = new THREE.Vector3(-forward.z, 0, forward.x);
  return {
    view: {
      from: toWorld(from.clone().addScaledVector(forward, -SIGHT_BEHIND).addScaledVector(right, SIGHT_SIDE).setY(from.y + SIGHT_HEIGHT)),
      at: toWorld(aimAt),
    },
    cameraYaw: Math.atan2(-forward.x, -forward.z),
  };
}
