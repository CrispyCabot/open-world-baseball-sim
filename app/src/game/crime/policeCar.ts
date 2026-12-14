import * as THREE from 'three';
import type { BodyPart } from '../vehicles/BodyPart.js';
import type { VehicleSpec } from '../vehicles/VehicleSpec.js';

const NAVY = '#16213a';

function lamps(front: number, back: number, y: number, x: number): BodyPart[] {
  return [-1, 1].flatMap((side) => [
    { z: [front - 0.02, front + 0.02], y: [y, y + 0.16], x: [side * x - 0.2, side * x + 0.2], finish: 'headlight' },
    { z: [back - 0.02, back + 0.02], y: [y + 0.05, y + 0.21], x: [side * x - 0.2, side * x + 0.2], finish: 'taillight' },
  ]) as BodyPart[];
}

/** A long white sedan with navy doors and a push bar: quicker and much tougher than anything in traffic, so it can ram. */
export const POLICE_CAR: VehicleSpec = {
  kind: 'police',
  name: 'police car',
  model: 'police',
  length: 4.9,
  width: 1.9,
  wheelRadius: 0.35,
  frontAxle: 1.5,
  rearAxles: [-1.45],
  parts: [
    { z: [-2.35, 2.3], y: [0.3, 0.95], finish: 'paint' },
    ...[-1, 1].map((side): BodyPart => ({ z: [-1.35, 1.05], y: [0.42, 0.9], x: side < 0 ? [-0.97, -0.94] : [0.94, 0.97], color: NAVY, finish: 'dark' })),
    { z: [-1.1, 0.9], y: [0.95, 1.42], x: [-0.84, 0.84], finish: 'glass' },
    { z: [-1.0, 0.8], y: [1.42, 1.5], x: [-0.82, 0.82], finish: 'paint' },
    { z: [-0.3, 0.2], y: [1.5, 1.56], x: [-0.62, 0.62], finish: 'dark' },
    { z: [1.2, 2.3], y: [0.95, 0.97], x: [-0.6, 0.6], color: NAVY, finish: 'dark' },
    { z: [2.3, 2.45], y: [0.28, 0.8], x: [-0.72, 0.72], finish: 'dark' },
    { z: [2.3, 2.36], y: [0.38, 0.54], x: [-0.8, 0.8], finish: 'chrome' },
    ...lamps(2.29, -2.34, 0.72, 0.66),
  ],
  colors: ['#f1f2f4'],
  maxSpeed: 40,
  acceleration: 14,
  maxSteer: 0.62,
  parkingWeight: 0,
  mass: 1900,
  toughness: 2.6,
  tuning: {
    brake: 30,
    steerRate: 5,
    stability: 0.6,
    cornering: 45,
    boost: { maxSpeed: 40, acceleration: 14, seconds: 1, recharge: 1, exhaust: [0.45, 0.35, -2.4] },
  },
};

const RED = new THREE.Color('#ff2a2a');
const BLUE = new THREE.Color('#2a6bff');
const OFF = new THREE.Color('#2a2c33');

/** The roof bar's two lenses, which flash red and blue in turn; unlit materials of their own so nothing else changes. */
export class LightBar {
  readonly group = new THREE.Group();
  private readonly red = new THREE.MeshBasicMaterial({ color: OFF });
  private readonly blue = new THREE.MeshBasicMaterial({ color: OFF });
  private clock = Math.random();

  constructor() {
    for (const [x, material] of [
      [-0.3, this.red],
      [0.3, this.blue],
    ] as const) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.11, 0.3), material);
      lens.position.set(x, 1.615, -0.05);
      this.group.add(lens);
    }
  }

  update(dt: number, on: boolean) {
    this.clock = (this.clock + dt * 2.2) % 1;
    const left = this.clock < 0.5;
    this.red.color.copy(on && left ? RED : OFF);
    this.blue.color.copy(on && !left ? BLUE : OFF);
  }

  dispose() {
    for (const child of this.group.children) if (child instanceof THREE.Mesh) child.geometry.dispose();
    this.red.dispose();
    this.blue.dispose();
    this.group.removeFromParent();
  }
}
