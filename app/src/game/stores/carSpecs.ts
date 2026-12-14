import { CAR_STATS, type CarModel } from '@owbs/shared';
import type { BodyPart } from '../vehicles/BodyPart.js';
import type { VehicleSpec } from '../vehicles/VehicleSpec.js';

const COLORS = ['#c8423a', '#e1a93c', '#2f6db3', '#e9e6df', '#25211e', '#4f8a6a', '#7b4fa0', '#d9dde2', '#ff7a1f', '#3fb6c8'];

function lamps(front: number, back: number, y: number, x: number): BodyPart[] {
  return [-1, 1].flatMap((side) => [
    { z: [front - 0.02, front + 0.02], y: [y, y + 0.14], x: [side * x - 0.18, side * x + 0.18], finish: 'headlight' },
    { z: [back - 0.02, back + 0.02], y: [y + 0.04, y + 0.18], x: [side * x - 0.18, side * x + 0.18], finish: 'taillight' },
  ]) as BodyPart[];
}

/** The body of each dealership model; z runs back to front, x across, y up. */
const SHAPES: Record<CarModel, Pick<VehicleSpec, 'model' | 'length' | 'width' | 'wheelRadius' | 'frontAxle' | 'rearAxles' | 'parts'> & { sport?: boolean }> = {
  zipHatch: {
    model: 'zipHatch', length: 3.6, width: 1.7, wheelRadius: 0.3, frontAxle: 1.15, rearAxles: [-1.1],
    parts: [
      { z: [-1.8, 1.8], y: [0.28, 0.9], finish: 'paint' },
      { z: [-1.7, 0.7], y: [0.9, 1.45], x: [-0.76, 0.76], topZ: [-1.65, 0.2], finish: 'glass' },
      { z: [-1.65, 0.2], y: [1.45, 1.52], x: [-0.74, 0.74], finish: 'paint' },
      ...lamps(1.82, -1.82, 0.66, 0.6),
    ],
  },
  familyWagon: {
    model: 'familyWagon', length: 4.8, width: 1.85, wheelRadius: 0.34, frontAxle: 1.5, rearAxles: [-1.45],
    parts: [
      { z: [-2.4, 2.4], y: [0.3, 0.95], finish: 'paint' },
      { z: [-2.3, 0.95], y: [0.95, 1.45], x: [-0.84, 0.84], finish: 'glass' },
      { z: [-2.3, 0.9], y: [1.45, 1.52], x: [-0.84, 0.84], finish: 'paint' },
      { z: [-1.9, 0.5], y: [1.52, 1.58], x: [-0.7, -0.62], finish: 'chrome' },
      { z: [-1.9, 0.5], y: [1.52, 1.58], x: [0.62, 0.7], finish: 'chrome' },
      { z: [-2.4, 2.4], y: [0.58, 0.66], x: [-0.94, 0.94], color: '#8a5a35', finish: 'dark' },
      ...lamps(2.42, -2.42, 0.72, 0.68),
    ],
  },
  boxVan: {
    model: 'boxVan', length: 5.2, width: 2.05, wheelRadius: 0.38, frontAxle: 1.75, rearAxles: [-1.7],
    parts: [
      { z: [-2.6, 2.6], y: [0.38, 1.1], finish: 'paint' },
      { z: [1.2, 2.25], y: [1.1, 1.85], x: [-0.96, 0.96], topZ: [1.2, 1.7], finish: 'glass' },
      { z: [-2.6, 1.2], y: [1.1, 2.55], finish: 'paint' },
      { z: [-2.0, 0.8], y: [1.7, 2.2], x: [-1.04, 1.04], color: '#f3d36b', finish: 'glow' },
      ...lamps(2.62, -2.62, 0.8, 0.75),
    ],
  },
  rallyCoupe: {
    model: 'rallyCoupe', length: 4.3, width: 1.85, wheelRadius: 0.34, frontAxle: 1.35, rearAxles: [-1.3],
    parts: [
      { z: [-2.15, 2.15], y: [0.32, 0.88], finish: 'paint' },
      { z: [-1.3, 0.7], y: [0.88, 1.3], x: [-0.8, 0.8], topZ: [-1.1, 0.3], finish: 'glass' },
      { z: [-1.1, 0.3], y: [1.3, 1.36], x: [-0.78, 0.78], finish: 'paint' },
      { z: [-0.6, 0.0], y: [1.36, 1.48], x: [-0.25, 0.25], finish: 'dark' },
      { z: [-2.2, -1.9], y: [1.0, 1.08], x: [-0.85, 0.85], finish: 'dark' },
      { z: [-2.0, -1.95], y: [0.88, 1.0], x: [-0.6, 0.6], finish: 'dark' },
      { z: [-0.4, 0.4], y: [0.5, 0.75], x: [-0.935, 0.935], color: '#ffffff', finish: 'paint' },
      ...lamps(2.17, -2.17, 0.64, 0.66),
    ],
  },
  muscle: {
    model: 'muscle', length: 4.9, width: 1.95, wheelRadius: 0.36, frontAxle: 1.6, rearAxles: [-1.45],
    parts: [
      { z: [-2.45, 2.45], y: [0.3, 0.86], finish: 'paint' },
      { z: [-1.5, 0.2], y: [0.86, 1.28], x: [-0.82, 0.82], topZ: [-1.3, -0.1], finish: 'glass' },
      { z: [-1.3, -0.1], y: [1.28, 1.34], x: [-0.8, 0.8], finish: 'paint' },
      { z: [0.6, 1.6], y: [0.86, 1.02], x: [-0.3, 0.3], finish: 'chrome' },
      { z: [0.3, 2.45], y: [0.862, 0.866], x: [-0.2, 0.2], color: '#ffffff', finish: 'paint' },
      { z: [-2.5, -2.45], y: [0.34, 0.5], x: [-0.9, 0.9], finish: 'chrome' },
      ...lamps(2.47, -2.47, 0.6, 0.72),
    ],
  },
  roadster: {
    model: 'roadster', length: 4.1, width: 1.8, wheelRadius: 0.33, frontAxle: 1.3, rearAxles: [-1.25], sport: true,
    parts: [
      { z: [-2.05, 2.05], y: [0.3, 0.82], topZ: [-2.0, 1.8], finish: 'paint' },
      { z: [0.1, 0.5], y: [0.82, 1.15], x: [-0.78, 0.78], topZ: [0.1, 0.2], finish: 'glass' },
      { z: [-0.9, 0.1], y: [0.82, 0.9], x: [-0.7, 0.7], color: '#5a3420', finish: 'dark' },
      { z: [-1.3, -0.9], y: [0.82, 1.05], x: [-0.6, -0.2], finish: 'paint' },
      { z: [-1.3, -0.9], y: [0.82, 1.05], x: [0.2, 0.6], finish: 'paint' },
      ...lamps(2.07, -2.07, 0.6, 0.64),
    ],
  },
  stretchLimo: {
    model: 'stretchLimo', length: 6.4, width: 1.95, wheelRadius: 0.34, frontAxle: 2.2, rearAxles: [-2.2],
    parts: [
      { z: [-3.2, 3.2], y: [0.3, 0.95], finish: 'paint' },
      { z: [-2.9, 1.5], y: [0.95, 1.42], x: [-0.86, 0.86], color: '#1a1c20', finish: 'glass' },
      { z: [-2.8, 1.4], y: [1.42, 1.5], x: [-0.84, 0.84], finish: 'paint' },
      { z: [-3.2, 3.2], y: [0.62, 0.68], x: [-0.99, 0.99], finish: 'chrome' },
      { z: [3.18, 3.24], y: [0.36, 0.6], x: [-0.8, 0.8], finish: 'chrome' },
      ...lamps(3.22, -3.22, 0.74, 0.7),
    ],
  },
  monsterPickup: {
    model: 'monsterPickup', length: 5.4, width: 2.3, wheelRadius: 0.72, frontAxle: 1.8, rearAxles: [-1.7],
    parts: [
      { z: [-2.7, 2.7], y: [1.0, 1.7], x: [-1.05, 1.05], finish: 'paint' },
      { z: [-0.1, 1.4], y: [1.7, 2.3], x: [-0.95, 0.95], finish: 'glass' },
      { z: [-0.1, 1.3], y: [2.3, 2.4], x: [-0.95, 0.95], finish: 'paint' },
      { z: [0.0, 1.2], y: [2.4, 2.5], x: [-0.9, 0.9], color: '#f3d36b', finish: 'glow' },
      { z: [-2.7, -0.1], y: [1.7, 2.0], x: [-1.05, -0.95], finish: 'paint' },
      { z: [-2.7, -0.1], y: [1.7, 2.0], x: [0.95, 1.05], finish: 'paint' },
      { z: [-2.4, 2.4], y: [0.55, 1.0], x: [-0.6, 0.6], finish: 'dark' },
      { z: [2.7, 2.8], y: [1.0, 1.4], x: [-1.0, 1.0], finish: 'chrome' },
      ...lamps(2.72, -2.72, 1.3, 0.8),
    ],
  },
  rocketGt: {
    model: 'rocketGt', length: 4.6, width: 2.0, wheelRadius: 0.35, frontAxle: 1.45, rearAxles: [-1.35], sport: true,
    parts: [
      { z: [-2.3, 2.3], y: [0.28, 0.72], topZ: [-2.3, 1.6], finish: 'paint' },
      { z: [-1.2, 0.9], y: [0.72, 1.12], x: [-0.82, 0.82], topZ: [-0.8, 0.2], topX: [-0.6, 0.6], finish: 'glass' },
      { z: [-2.3, -1.8], y: [0.72, 1.3], x: [-0.85, -0.75], finish: 'paint' },
      { z: [-2.3, -1.8], y: [0.72, 1.3], x: [0.75, 0.85], finish: 'paint' },
      { z: [-2.35, -1.95], y: [1.3, 1.36], x: [-1.0, 1.0], finish: 'dark' },
      { z: [-2.32, -2.28], y: [0.4, 0.55], x: [-0.7, 0.7], color: '#3fb6c8', finish: 'glow' },
      ...lamps(2.32, -2.32, 0.5, 0.7),
    ],
  },
};

const specs = new Map<CarModel, VehicleSpec>();

/** A drivable spec for a dealership model, its handling taken from the shared car stats. */
export function dealerSpec(model: CarModel): VehicleSpec {
  const found = specs.get(model);
  if (found) return found;
  const stats = CAR_STATS[model];
  const shape = SHAPES[model];
  const spec: VehicleSpec = {
    kind: 'dealerCar',
    name: stats.name,
    model: shape.model,
    length: shape.length,
    width: shape.width,
    wheelRadius: shape.wheelRadius,
    frontAxle: shape.frontAxle,
    rearAxles: shape.rearAxles,
    parts: shape.parts,
    colors: COLORS,
    maxSpeed: stats.topSpeed,
    acceleration: stats.acceleration,
    maxSteer: stats.steering,
    parkingWeight: 0,
    mass: stats.mass,
    toughness: stats.toughness,
    ...(shape.sport ? { sportWheels: true } : {}),
    ...(stats.boost
      ? {
          tuning: {
            brake: 36,
            steerRate: 6,
            stability: 0.8,
            cornering: 72,
            boost: { maxSpeed: 68, acceleration: 30, seconds: 4.5, recharge: 7, exhaust: [0.35, 0.45, -2.32] as [number, number, number] },
          },
        }
      : {}),
  };
  specs.set(model, spec);
  return spec;
}

export const CAR_COLORS = COLORS;
