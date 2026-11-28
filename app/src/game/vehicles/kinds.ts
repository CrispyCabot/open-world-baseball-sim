import type { BodyPart } from './BodyPart.js';
import { SUPER_CAR_PARTS } from './superCar.js';
import type { TrailerSpec } from './TrailerSpec.js';
import type { VehicleKind, VehicleSpec } from './VehicleSpec.js';

const CAR_COLORS = ['#c8423a', '#e1a93c', '#2f6db3', '#e9e6df', '#3a3d42', '#4f8a6a', '#7b4fa0', '#9aa3ab'];
const WORK_COLORS = ['#e9e6df', '#d8d4ca', '#2f6db3', '#c8423a', '#3a3d42'];

function lights(front: number, back: number, y: number, halfWidth: number): BodyPart[] {
  const x = halfWidth - 0.35;
  return [-1, 1].flatMap((side) => [
    { z: [front - 0.02, front + 0.02], y: [y, y + 0.16], x: [side * x - 0.2, side * x + 0.2], finish: 'headlight' },
    { z: [back - 0.02, back + 0.02], y: [y + 0.05, y + 0.21], x: [side * x - 0.2, side * x + 0.2], finish: 'taillight' },
  ]) as BodyPart[];
}

function sides(z: [number, number], y: [number, number], halfWidth: number, thickness: number): BodyPart[] {
  return [
    { z, y, x: [-halfWidth, -halfWidth + thickness], finish: 'paint' },
    { z, y, x: [halfWidth - thickness, halfWidth], finish: 'paint' },
  ];
}

const semiCab: BodyPart[] = [
  { z: [-3.2, 3.2], y: [0.5, 0.85], finish: 'dark' },
  { z: [0.6, 3.2], y: [0.85, 2.0], finish: 'paint' },
  { z: [0.75, 3.1], y: [2.0, 2.75], x: [-1.15, 1.15], finish: 'glass' },
  { z: [0.6, 3.1], y: [2.75, 2.95], finish: 'paint' },
  { z: [-0.45, 0.6], y: [0.85, 3.3], finish: 'paint' },
  { z: [-2.7, -0.6], y: [0.85, 1.0], x: [-1, 1], finish: 'dark' },
  { z: [3.2, 3.3], y: [0.6, 1.5], x: [-0.9, 0.9], finish: 'chrome' },
  ...lights(3.3, -3.2, 1.05, 1.25),
];

const boxTrailer: TrailerSpec = {
  length: 13.5,
  width: 2.55,
  hitch: -1.6,
  kingpin: 5.75,
  axles: [-4.9, -6.1],
  wheelRadius: 0.52,
  mass: 9000,
  parts: [
    { z: [-6.75, 6.75], y: [1.25, 4.0], finish: 'cargo' },
    { z: [-6.75, 6.75], y: [1.05, 1.25], finish: 'dark' },
    { z: [3.2, 3.6], y: [0.0, 1.05], x: [-0.9, 0.9], finish: 'dark' },
    { z: [-6.8, -6.74], y: [1.3, 1.46], x: [-1.1, -0.7], finish: 'taillight' },
    { z: [-6.8, -6.74], y: [1.3, 1.46], x: [0.7, 1.1], finish: 'taillight' },
  ],
};

const specs: VehicleSpec[] = [
  {
    kind: 'sedan',
    name: 'sedan',
    length: 4.6,
    width: 1.85,
    wheelRadius: 0.34,
    frontAxle: 1.42,
    rearAxles: [-1.38],
    parts: [
      { z: [-2.3, 2.3], y: [0.3, 0.95], finish: 'paint' },
      { z: [-1.05, 0.85], y: [0.95, 1.42], x: [-0.82, 0.82], finish: 'glass' },
      { z: [-0.95, 0.75], y: [1.42, 1.5], x: [-0.8, 0.8], finish: 'paint' },
      { z: [2.28, 2.34], y: [0.36, 0.52], x: [-0.8, 0.8], finish: 'chrome' },
      ...lights(2.32, -2.32, 0.72, 0.92),
    ],
    colors: CAR_COLORS,
    maxSpeed: 32,
    acceleration: 10,
    maxSteer: 0.62,
    parkingWeight: 5,
    mass: 1500,
  },
  {
    kind: 'suv',
    name: 'SUV',
    length: 4.9,
    width: 2.0,
    wheelRadius: 0.42,
    frontAxle: 1.5,
    rearAxles: [-1.5],
    parts: [
      { z: [-2.45, 2.45], y: [0.4, 1.15], finish: 'paint' },
      { z: [-2.3, 1.2], y: [1.15, 1.78], x: [-0.92, 0.92], finish: 'glass' },
      { z: [-2.3, 1.1], y: [1.78, 1.9], x: [-0.92, 0.92], finish: 'paint' },
      { z: [-1.8, 0.6], y: [1.9, 1.96], x: [-0.75, 0.75], finish: 'dark' },
      { z: [2.42, 2.5], y: [0.4, 0.65], finish: 'dark' },
      ...lights(2.47, -2.47, 0.9, 1.0),
    ],
    colors: CAR_COLORS,
    maxSpeed: 30,
    acceleration: 9,
    maxSteer: 0.6,
    parkingWeight: 4,
    mass: 2100,
  },
  {
    kind: 'pickup',
    name: 'pickup truck',
    length: 5.6,
    width: 2.0,
    wheelRadius: 0.44,
    frontAxle: 1.85,
    rearAxles: [-1.7],
    parts: [
      { z: [-2.8, 2.8], y: [0.45, 1.15], finish: 'paint' },
      { z: [0.0, 1.55], y: [1.15, 1.82], x: [-0.92, 0.92], finish: 'glass' },
      { z: [0.0, 1.45], y: [1.82, 1.92], x: [-0.92, 0.92], finish: 'paint' },
      ...sides([-2.8, -0.05], [1.15, 1.55], 1.0, 0.1),
      { z: [-2.8, -2.7], y: [1.15, 1.55], finish: 'paint' },
      { z: [-2.7, -0.05], y: [1.1, 1.16], x: [-0.9, 0.9], finish: 'dark' },
      { z: [2.78, 2.86], y: [0.45, 0.85], finish: 'chrome' },
      ...lights(2.84, -2.84, 0.95, 1.0),
    ],
    colors: CAR_COLORS,
    maxSpeed: 29,
    acceleration: 8.5,
    maxSteer: 0.58,
    parkingWeight: 3,
    mass: 2300,
  },
  {
    kind: 'boxTruck',
    name: 'box truck',
    length: 7.4,
    width: 2.4,
    wheelRadius: 0.48,
    frontAxle: 2.65,
    rearAxles: [-2.35],
    parts: [
      { z: [-3.7, 3.7], y: [0.45, 0.7], finish: 'dark' },
      { z: [2.0, 3.7], y: [0.7, 1.65], finish: 'paint' },
      { z: [2.1, 3.55], y: [1.65, 2.45], x: [-1.1, 1.1], finish: 'glass' },
      { z: [2.0, 3.55], y: [2.45, 2.65], finish: 'paint' },
      { z: [-3.7, 1.9], y: [0.7, 3.5], finish: 'cargo' },
      ...lights(3.72, -3.72, 0.95, 1.2),
    ],
    colors: WORK_COLORS,
    maxSpeed: 23,
    acceleration: 5.5,
    maxSteer: 0.55,
    parkingWeight: 1.2,
    mass: 7000,
  },
  {
    kind: 'bus',
    name: 'bus',
    length: 12,
    width: 2.55,
    wheelRadius: 0.5,
    frontAxle: 3.9,
    rearAxles: [-3.4],
    parts: [
      { z: [-6, 6], y: [0.35, 1.4], finish: 'paint' },
      { z: [-5.9, 5.95], y: [1.4, 2.45], x: [-1.24, 1.24], finish: 'glass' },
      { z: [-6, 6], y: [2.45, 3.1], finish: 'paint' },
      { z: [-3, 1], y: [3.1, 3.35], x: [-0.9, 0.9], finish: 'dark' },
      { z: [5.98, 6.04], y: [2.7, 3.0], x: [-0.9, 0.9], finish: 'headlight' },
      ...lights(6.02, -6.02, 0.75, 1.27),
    ],
    colors: ['#e7b416', '#2f6db3', '#c8423a', '#e9e6df', '#4f8a6a'],
    maxSpeed: 21,
    acceleration: 3.8,
    maxSteer: 0.6,
    parkingWeight: 0.8,
    mass: 12500,
  },
  {
    kind: 'semi',
    name: 'semi truck',
    length: 6.4,
    width: 2.5,
    wheelRadius: 0.52,
    frontAxle: 2.4,
    rearAxles: [-1.5, -2.65],
    parts: semiCab,
    colors: ['#c8423a', '#2f6db3', '#e9e6df', '#3a3d42', '#e1a93c', '#4f8a6a'],
    maxSpeed: 26,
    acceleration: 5,
    maxSteer: 0.6,
    parkingWeight: 0.6,
    mass: 8500,
  },
  {
    kind: 'semiTrailer',
    name: 'semi truck with a trailer',
    length: 6.4,
    width: 2.5,
    wheelRadius: 0.52,
    frontAxle: 2.4,
    rearAxles: [-1.5, -2.65],
    parts: semiCab,
    colors: ['#c8423a', '#2f6db3', '#e9e6df', '#3a3d42', '#e1a93c', '#4f8a6a'],
    maxSpeed: 24,
    acceleration: 3.6,
    maxSteer: 0.6,
    parkingWeight: 0.6,
    mass: 8500,
    trailer: boxTrailer,
  },
  {
    kind: 'superCar',
    name: 'super car',
    length: 4.7,
    width: 2.0,
    wheelRadius: 0.36,
    frontAxle: 1.42,
    rearAxles: [-1.36],
    parts: SUPER_CAR_PARTS,
    colors: ['#9fe01f'],
    maxSpeed: 48,
    acceleration: 17,
    maxSteer: 0.72,
    parkingWeight: 0,
    mass: 1400,
    toughness: 1.8,
    sportWheels: true,
    tuning: {
      brake: 38,
      steerRate: 6,
      stability: 0.8,
      cornering: 75,
      boost: { maxSpeed: 66, acceleration: 30, seconds: 4, recharge: 7, exhaust: [0.19, 0.37, -2.38] },
    },
  },
];

export const VEHICLE_KINDS = new Map<VehicleKind, VehicleSpec>(specs.map((spec) => [spec.kind, spec]));

export function vehicleSpec(kind: VehicleKind): VehicleSpec {
  const spec = VEHICLE_KINDS.get(kind);
  if (!spec) throw new Error(`no vehicle ${kind}`);
  return spec;
}

/** How far the whole rig reaches behind the cab's centre, trailer included. */
export function rearReach(spec: VehicleSpec): number {
  const trailer = spec.trailer;
  return trailer ? -trailer.hitch + trailer.kingpin + trailer.length / 2 : spec.length / 2;
}
