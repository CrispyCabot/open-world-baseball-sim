import * as THREE from 'three';
import type { BodyPart } from './BodyPart.js';
import { ellipsoid, flattenBelow, lathe, limb } from './shapes.js';

export const THIGH = 0.45;
export const SHIN = 0.45;
export const UPPER_ARM = 0.3;
export const FOREARM = 0.26;
export const HIP_SPREAD = 0.11;
export const SHOULDER_SPREAD = 0.25;
export const SHOULDER_HEIGHT = 0.56;
/** The head's centre in the torso's space, and its half sizes. */
export const HEAD_CENTER = new THREE.Vector3(0, 0.81, 0.005);
export const HEAD_RADII = new THREE.Vector3(0.1, 0.122, 0.112);
const TORSO_DEPTH = 0.66;
const SOLE = -SHIN - 0.055;

/** Half the torso's width at each height in the torso's space, from the hem up to the neck. */
const TORSO: readonly (readonly [y: number, radius: number])[] = [
  [-0.035, 0.167],
  [0.1, 0.16],
  [0.2, 0.157],
  [0.31, 0.171],
  [0.42, 0.19],
  [0.5, 0.2],
  [0.56, 0.196],
  [0.605, 0.15],
  [0.64, 0.085],
  [0.66, 0.05],
];

function torsoRadius(y: number): number {
  for (let n = 1; n < TORSO.length; n++) {
    const [y1, r1] = TORSO[n] as readonly [number, number];
    const [y0, r0] = TORSO[n - 1] as readonly [number, number];
    if (y <= y1) return THREE.MathUtils.lerp(r0, r1, THREE.MathUtils.clamp((y - y0) / (y1 - y0), 0, 1));
  }
  return 0;
}

/** How far in front of the torso's axis its surface is at a point across and up, plus a layer's thickness. */
export function torsoFront(x: number, y: number, inflate = 0): number {
  const radius = torsoRadius(y) + inflate;
  return TORSO_DEPTH * Math.sqrt(Math.max(0, radius * radius - x * x));
}

/** The torso's shape between two heights, grown by inflate, for clothes worn over it. */
export function torsoGeometry(inflate = 0, from = -Infinity, to = Infinity, segments = 10): THREE.BufferGeometry {
  const rings = TORSO.filter(([y]) => y >= from && y <= to).map(([y, radius]) => [radius + inflate, y] as const);
  return lathe(rings, segments, TORSO_DEPTH);
}

function at(geometry: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry {
  if (rx || ry || rz) geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  return geometry.translate(x, y, z);
}

function head(): BodyPart[] {
  const { x, y, z } = HEAD_CENTER;
  const surface = (px: number, py: number) => z + HEAD_RADII.z * Math.sqrt(Math.max(0, 1 - (px / HEAD_RADII.x) ** 2 - (py / HEAD_RADII.y) ** 2));
  const parts: BodyPart[] = [
    { bone: 'torso', region: 'skin', geometry: at(ellipsoid(HEAD_RADII.x, HEAD_RADII.y, HEAD_RADII.z, 12, 9), x, y, z) },
    { bone: 'torso', region: 'skin', geometry: at(ellipsoid(0.014, 0.024, 0.02, 6, 4), x, y - 0.014, surface(0, -0.014) - 0.004, -0.25) },
    { bone: 'torso', region: 'lip', geometry: at(ellipsoid(0.023, 0.006, 0.008, 6, 3), x, y - 0.056, surface(0, -0.056) - 0.003) },
  ];
  for (const side of [-1, 1]) {
    parts.push(
      { bone: 'torso', region: 'eye', geometry: at(ellipsoid(0.014, 0.01, 0.007, 6, 4), side * 0.036, y + 0.014, surface(0.036, 0.014) - 0.003) },
      { bone: 'torso', region: 'hair', geometry: at(ellipsoid(0.021, 0.005, 0.007, 5, 3), side * 0.038, y + 0.036, surface(0.038, 0.036) - 0.002, 0, 0, side * -0.12) },
      { bone: 'torso', region: 'skin', geometry: at(ellipsoid(0.013, 0.03, 0.022, 6, 4), side * (HEAD_RADII.x - 0.003), y - 0.002, z - 0.008) },
    );
  }
  return parts;
}

function leg(bone: 'hipL' | 'hipR', knee: 'kneeL' | 'kneeR'): BodyPart[] {
  const shoe = at(ellipsoid(0.053, 0.05, 0.13, 9, 6), 0, -SHIN - 0.012, 0.045);
  const sole = flattenBelow(shoe, SOLE);
  return [
    { bone, region: 'pants', geometry: limb(THIGH, [0.09, 0.086, 0.077, 0.068, 0.062]) },
    { bone: knee, region: 'pants', geometry: limb(SHIN - 0.01, [0.062, 0.066, 0.056, 0.045, 0.041]) },
    { bone: knee, region: 'shoes', geometry: shoe, overrides: { region: 'sole', vertices: sole } },
  ];
}

function arm(shoulder: 'shoulderL' | 'shoulderR', elbow: 'elbowL' | 'elbowR'): BodyPart[] {
  const sleeve = lathe(
    [
      [0.046, -0.15],
      [0.056, -0.15],
      [0.06, -0.08],
      [0.064, -0.02],
      [0.035, 0.05],
    ],
    7,
  );
  return [
    { bone: shoulder, region: 'shirt', geometry: at(ellipsoid(0.07, 0.074, 0.07, 8, 6), 0, -0.01, 0) },
    { bone: shoulder, region: 'shirt', geometry: sleeve },
    { bone: shoulder, region: 'skin', geometry: limb(UPPER_ARM, [0.047, 0.046, 0.043, 0.04]) },
    { bone: elbow, region: 'skin', geometry: limb(0.21, [0.04, 0.042, 0.036, 0.03]) },
    { bone: elbow, region: 'skin', geometry: at(ellipsoid(0.023, 0.052, 0.041, 7, 5), 0, -0.262, 0.004) },
    { bone: elbow, region: 'skin', geometry: at(ellipsoid(0.014, 0.03, 0.014, 5, 4), 0, -0.238, 0.04, -0.55) },
  ];
}

/** Everything but the hair: torso, head and face, pelvis, legs with shoes, arms with hands. */
export function bodyParts(): BodyPart[] {
  const collar = new THREE.TorusGeometry(0.068, 0.016, 3, 10).rotateX(Math.PI / 2).scale(1, 1, 0.9).translate(0, 0.65, 0);
  return [
    { bone: 'torso', region: 'shirt', geometry: torsoGeometry() },
    { bone: 'torso', region: 'collar', geometry: collar },
    { bone: 'torso', region: 'skin', geometry: lathe([[0.05, 0.6], [0.049, 0.68], [0.047, 0.75]], 8) },
    ...head(),
    { bone: 'hips', region: 'pants', geometry: at(ellipsoid(0.155, 0.12, 0.098, 10, 6), 0, 0.02, 0) },
    ...leg('hipL', 'kneeL'),
    ...leg('hipR', 'kneeR'),
    ...arm('shoulderL', 'elbowL'),
    ...arm('shoulderR', 'elbowR'),
  ];
}
