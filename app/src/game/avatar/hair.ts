import type { FacialHair, HairStyle } from '@owbs/shared';
import * as THREE from 'three';
import { HEAD_CENTER, HEAD_RADII } from './body.js';
import type { BodyPart } from './BodyPart.js';
import { aroundHead, ellipsoid, limb, patch } from './shapes.js';

const ROUND: readonly [number, number] = [-Math.PI, Math.PI];
const FACE: readonly [number, number] = [-1.4, 1.4];
const TOP = () => 0;

function grown(by: number, y = by): THREE.Vector3 {
  return HEAD_RADII.clone().add(new THREE.Vector3(by, y, by));
}

function onHead(geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0): THREE.BufferGeometry {
  return geometry.translate(HEAD_CENTER.x + x, HEAD_CENTER.y + y, HEAD_CENTER.z + z);
}

function crop(by: number, front: number, side: number, back: number): THREE.BufferGeometry {
  return onHead(patch(grown(by), ROUND, TOP, aroundHead(front, side, back), 14, 5));
}

/** Hair that a cap hides is left off under one; the rest hangs below its rim. */
function hair(style: HairStyle, cap: boolean): THREE.BufferGeometry[] {
  const short = () => crop(0.013, 0.95, 1.5, 1.95);
  switch (style) {
    case 'short':
      return [short()];
    case 'buzz':
      return [crop(0.005, 0.92, 1.45, 1.9)];
    case 'long': {
      const fall = new THREE.LatheGeometry(
        [new THREE.Vector2(0.15, -0.22), new THREE.Vector2(0.135, -0.1), new THREE.Vector2(0.118, 0.01), new THREE.Vector2(0.105, 0.06)],
        10,
        Math.PI * 0.42,
        Math.PI * 1.16,
      ).scale(1, 1, 1.08);
      return [crop(0.014, 0.95, 1.7, 2.1), onHead(fall, 0, 0, -0.004)];
    }
    case 'ponytail': {
      const tail = limb(0.24, [0.042, 0.05, 0.04, 0.026], 6).rotateX(0.45);
      return [short(), onHead(tail, 0, 0.03, -0.115)];
    }
    case 'mohawk':
      return cap ? [] : [onHead(ellipsoid(0.022, 0.07, 0.128, 6, 6), 0, 0.085, -0.02)];
    case 'afro':
      if (cap) return [short()];
      return [onHead(patch(new THREE.Vector3(0.168, 0.158, 0.168), ROUND, TOP, aroundHead(1.05, 1.75, 2.25), 14, 6), 0, 0.03, -0.015)];
    case 'bald':
      return [];
  }
}

function beard(style: FacialHair): THREE.BufferGeometry[] {
  const moustache = () => onHead(ellipsoid(0.04, 0.011, 0.012, 7, 3), 0, -0.04, 0.101);
  switch (style) {
    case 'none':
      return [];
    case 'stubble':
      return [onHead(patch(grown(0.003), FACE, aroundHead(1.98, 1.6, 1.6), () => Math.PI - 0.12, 10, 4))];
    case 'moustache':
      return [moustache()];
    case 'goatee':
      return [moustache(), onHead(ellipsoid(0.03, 0.036, 0.02, 6, 4), 0, -0.096, 0.064)];
    case 'beard':
      return [moustache(), onHead(patch(grown(0.012, 0.022), FACE, aroundHead(2.14, 1.7, 1.7), () => Math.PI - 0.08, 10, 4))];
  }
}

function baseballCap(): THREE.BufferGeometry[] {
  const crown = onHead(patch(grown(0.022, 0.024), ROUND, TOP, aroundHead(1.22, 1.38, 1.5), 14, 4), 0, 0.006, 0);
  const brim = new THREE.CylinderGeometry(0.1, 0.106, 0.012, 12, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.6).rotateX(0.14);
  const button = ellipsoid(0.014, 0.008, 0.014, 5, 3);
  return [crown, onHead(brim, 0, 0.046, 0.055), onHead(button, 0, HEAD_RADII.y + 0.028, 0)];
}

/** The pieces of a hair style, facial hair and cap, all on the torso's bone. */
export function styleParts(style: HairStyle, face: FacialHair, cap: boolean): BodyPart[] {
  return [
    ...hair(style, cap).map((geometry): BodyPart => ({ bone: 'torso', region: 'hair', geometry })),
    ...beard(face).map((geometry): BodyPart => ({ bone: 'torso', region: face === 'stubble' ? 'stubble' : 'hair', geometry })),
    ...(cap ? baseballCap().map((geometry): BodyPart => ({ bone: 'torso', region: 'cap', geometry })) : []),
  ];
}
