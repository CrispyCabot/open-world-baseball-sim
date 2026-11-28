import * as THREE from 'three';
import type { PitchPlan } from '../PitchPlan.js';
import { ZONE } from '../zone.js';
import type { PitcherController } from './PitcherController.js';

/** Fielding practice wants hittable pitches: the same fastball down the middle every time. */
export class PracticePitcherBot implements PitcherController {
  plan(): PitchPlan {
    return { kind: 'fastball', fastball: 30, target: new THREE.Vector2(0, (ZONE.bottom + ZONE.top) / 2) };
  }
}
