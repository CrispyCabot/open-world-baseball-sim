import type { StoreKind } from '@owbs/shared';
import * as THREE from 'three';
import { ShapeBuilder } from './ShapeBuilder.js';

/** Every item model faces +z with its back on z = 0, so it hangs flat against a wall slot. */
const cache = new Map<string, THREE.BufferGeometry>();

const LEATHER = ['#b5793f', '#7a4a26', '#25211e', '#9c2f2b', '#2d4f8a', '#c58b48', '#d4a92f', '#5a3420'];
const WOOD = ['#e2c08d', '#c9c3bb', '#d8b27a', '#e9d3a6', '#c99a62', '#a87442', '#2a2b2e', '#8d6a3f'];
const GRIP = ['#c8423a', '#2f6db3', '#25211e', '#e1a93c', '#ffffff', '#3a7d44', '#25211e', '#7b4fa0'];

function glove(index: number): THREE.BufferGeometry {
  const shape = new ShapeBuilder();
  const leather = LEATHER[index % LEATHER.length] ?? '#b5793f';
  const lace = index === 2 ? '#e8d9b5' : '#3b2414';
  const scale = index === 0 ? 0.8 : 1;
  if (index === 4) {
    shape.add(new THREE.CylinderGeometry(0.17 * scale, 0.17 * scale, 0.08, 14), leather, 0, 0, 0.05, Math.PI / 2);
    shape.add(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 12), '#3b2414', 0, 0.02, 0.095, Math.PI / 2);
    shape.box(leather, 0.17, -0.02, 0.05, 0.08, 0.14, 0.07, 0, 0, -0.5);
    return shape.build();
  }
  const long = index === 3 ? 1.25 : 1;
  shape.box(leather, 0, -0.04, 0.04, 0.24 * scale, 0.26 * scale * long, 0.07);
  for (let finger = 0; finger < 4; finger++) {
    const x = (-0.09 + finger * 0.06) * scale;
    shape.box(leather, x, (0.16 + (finger === 1 || finger === 2 ? 0.02 : 0)) * scale * long, 0.045, 0.052 * scale, 0.17 * scale, 0.06, 0, 0, (finger - 1.5) * 0.08);
  }
  shape.box(leather, 0.16 * scale, 0.0, 0.045, 0.06 * scale, 0.17 * scale, 0.06, 0, 0, -0.7);
  shape.box(lace, 0.1 * scale, 0.1 * scale, 0.08, 0.07 * scale, 0.1 * scale, 0.012, 0, 0, -0.35);
  shape.box(lace, 0, -0.17 * scale * long, 0.078, 0.22 * scale, 0.02, 0.012);
  if (index >= 6) shape.box('#f2c14e', 0, -0.06, 0.08, 0.06, 0.06, 0.01);
  return shape.build();
}

function bat(index: number): THREE.BufferGeometry {
  const shape = new ShapeBuilder();
  const wood = WOOD[index % WOOD.length] ?? '#e2c08d';
  const grip = GRIP[index % GRIP.length] ?? '#25211e';
  const length = index === 0 ? 0.62 : 0.84;
  const along = (geometry: THREE.BufferGeometry, paint: string, x: number) => shape.add(geometry, paint, x, 0, 0.05, 0, 0, Math.PI / 2);
  along(new THREE.CylinderGeometry(0.034, 0.03, length * 0.45, 10), wood, length * 0.26);
  along(new THREE.CylinderGeometry(0.03, 0.014, length * 0.38, 10), wood, -length * 0.15);
  along(new THREE.CylinderGeometry(0.016, 0.016, length * 0.16, 8), grip, -length * 0.42);
  along(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 10), grip, -length * 0.5);
  if (index === 7) along(new THREE.CylinderGeometry(0.036, 0.036, 0.04, 10), '#d4a92f', length * 0.1);
  shape.box('#5b5f63', -0.18, -0.06, 0.02, 0.03, 0.08, 0.04).box('#5b5f63', 0.18, -0.06, 0.02, 0.03, 0.08, 0.04);
  return shape.build();
}

function grocery(index: number): THREE.BufferGeometry {
  const shape = new ShapeBuilder();
  shape.box('#d8d4ca', 0, -0.13, 0.15, 0.62, 0.025, 0.3);
  const row = (count: number, draw: (x: number) => void) => {
    for (let n = 0; n < count; n++) draw(-0.22 + (n * 0.44) / Math.max(1, count - 1));
  };
  switch (index) {
    case 0:
      shape.box('#9a6a3a', 0, -0.07, 0.15, 0.5, 0.1, 0.26);
      row(4, (x) => shape.add(new THREE.IcosahedronGeometry(0.05, 0), x > 0 ? '#7fb23a' : '#c8302a', x, 0.0, 0.15));
      break;
    case 1:
      row(3, (x) => shape.box('#c58b48', x, -0.06, 0.15, 0.13, 0.1, 0.22).box('#e1b77a', x, -0.005, 0.15, 0.11, 0.02, 0.2));
      break;
    case 2:
      row(4, (x) => shape.box('#f4f2ec', x, -0.02, 0.15, 0.08, 0.2, 0.08).box('#2f6db3', x, 0.09, 0.15, 0.05, 0.03, 0.05));
      break;
    case 3:
      row(2, (x) => shape.box('#d9c7a5', x, -0.08, 0.15, 0.26, 0.07, 0.12));
      break;
    case 4:
      row(3, (x) => shape.box(['#c8423a', '#e1a93c', '#2f6db3'][Math.round((x + 0.22) / 0.22)] ?? '#c8423a', x, 0.0, 0.12, 0.13, 0.25, 0.06));
      break;
    case 5:
      row(3, (x) => shape.add(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 3), '#f2c14e', x, -0.085, 0.15, 0, 0.4));
      break;
    case 6:
      row(3, (x) => shape.box('#5a3420', x, -0.02, 0.15, 0.12, 0.2, 0.08).box('#e9e6df', x, 0.0, 0.195, 0.07, 0.07, 0.01));
      break;
    default:
      row(2, (x) => shape.box('#f4f2ec', x, -0.105, 0.15, 0.24, 0.025, 0.16).box('#a52a2a', x, -0.08, 0.15, 0.19, 0.03, 0.12));
  }
  return shape.build();
}

function jewelry(index: number): THREE.BufferGeometry {
  const shape = new ShapeBuilder();
  const gold = '#e7c25b';
  const silver = '#d9dde2';
  const gem = index === 5 ? '#2a4fd1' : '#d9f2ff';
  shape.box('#241e2e', 0, -0.06, 0.08, 0.3, 0.2, 0.12);
  const metal = index === 0 ? silver : gold;
  switch (index) {
    case 0:
    case 7:
      shape.add(new THREE.TorusGeometry(index === 7 ? 0.05 : 0.035, index === 7 ? 0.016 : 0.009, 6, 16), metal, 0, 0.07, 0.11);
      if (index === 7) shape.add(new THREE.OctahedronGeometry(0.025), '#2a4fd1', 0, 0.125, 0.11);
      break;
    case 1:
      for (const x of [-0.05, 0.05]) shape.add(new THREE.TorusGeometry(0.035, 0.006, 6, 16), metal, x, 0.02, 0.145);
      break;
    case 2:
      shape.add(new THREE.TorusGeometry(0.09, 0.012, 6, 20), '#f6f1e6', 0, 0.0, 0.145);
      break;
    case 3:
      shape.add(new THREE.TorusGeometry(0.09, 0.016, 5, 20), metal, 0, 0.0, 0.145);
      break;
    case 4:
      for (const x of [-0.04, 0.04]) shape.add(new THREE.OctahedronGeometry(0.018), gem, x, 0.0, 0.15);
      break;
    case 5:
      shape.add(new THREE.TorusGeometry(0.08, 0.005, 4, 20), metal, 0, 0.02, 0.145).add(new THREE.OctahedronGeometry(0.03), gem, 0, -0.07, 0.15);
      break;
    default:
      shape.add(new THREE.TorusGeometry(0.06, 0.008, 5, 20), metal, 0, 0.0, 0.145);
      for (let n = 0; n < 6; n++) shape.add(new THREE.OctahedronGeometry(0.012), gem, Math.cos(n) * 0.06, Math.sin(n) * 0.06, 0.155);
  }
  return shape.build();
}

function mechanic(index: number): THREE.BufferGeometry {
  const shape = new ShapeBuilder();
  shape.box('#5b5f63', 0, -0.13, 0.15, 0.62, 0.025, 0.3);
  switch (index) {
    case 0:
      for (const x of [-0.15, 0, 0.15]) shape.box('#e1a93c', x, -0.02, 0.15, 0.1, 0.2, 0.07).box('#25211e', x, 0.1, 0.15, 0.03, 0.04, 0.03);
      break;
    case 1:
      for (const x of [-0.12, -0.04, 0.04, 0.12]) shape.add(new THREE.CylinderGeometry(0.014, 0.018, 0.16, 6), '#e9e6df', x, -0.04, 0.15);
      break;
    case 2:
      for (const x of [-0.1, 0.1]) shape.box('#3a3d42', x, -0.05, 0.15, 0.16, 0.12, 0.04).box('#8a5a35', x, -0.05, 0.175, 0.14, 0.1, 0.01);
      break;
    case 3:
      shape.box('#25211e', 0, -0.03, 0.15, 0.32, 0.18, 0.18).box('#c8423a', -0.1, 0.075, 0.15, 0.04, 0.03, 0.04).box('#2f6db3', 0.1, 0.075, 0.15, 0.04, 0.03, 0.04);
      break;
    case 4:
      shape.add(new THREE.TorusGeometry(0.15, 0.06, 6, 18), '#25211e', 0, 0.06, 0.1);
      break;
    case 5:
      shape.add(new THREE.CylinderGeometry(0.045, 0.045, 0.46, 10), '#b7bcc2', 0, -0.05, 0.12, 0, 0, Math.PI / 2);
      shape.add(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10), '#3a3d42', 0.25, -0.05, 0.12, 0, 0, Math.PI / 2);
      break;
    case 6:
      shape.add(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 18), '#d9dde2', 0, 0.06, 0.06, Math.PI / 2);
      for (let n = 0; n < 5; n++) shape.box('#8f969d', Math.cos((n / 5) * Math.PI * 2) * 0.08, 0.06 + Math.sin((n / 5) * Math.PI * 2) * 0.08, 0.095, 0.03, 0.12, 0.01, 0, 0, (n / 5) * Math.PI * 2);
      break;
    default:
      shape.add(new THREE.TorusGeometry(0.08, 0.04, 6, 14), '#b7bcc2', 0, 0.02, 0.12);
      shape.add(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 10), '#c8423a', 0.12, 0.08, 0.12, 0, 0, Math.PI / 2);
  }
  return shape.build();
}

const TOPPINGS = ['#f3d36b', '#b8302a', '#3d8a3d', '#6a9a3a', '#f0a830', '#7a3f1d', '#8a2b1f', '#2a2b2e'];

function pizza(index: number): THREE.BufferGeometry {
  const shape = new ShapeBuilder();
  const tilt = -1.2;
  shape.box('#8a5a35', 0, -0.13, 0.12, 0.42, 0.02, 0.2);
  shape.add(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 16), '#d9a35b', 0, 0.02, 0.1, tilt);
  shape.add(new THREE.CylinderGeometry(0.175, 0.175, 0.03, 16), index === 2 ? '#c8402e' : '#f3d36b', 0, 0.022, 0.104, tilt);
  const topping = TOPPINGS[index % TOPPINGS.length] ?? '#b8302a';
  const count = index === 0 ? 0 : 7;
  for (let n = 0; n < count; n++) {
    const angle = (n / count) * Math.PI * 2;
    const r = n === 0 ? 0 : 0.1;
    const x = Math.cos(angle) * r;
    const up = Math.sin(angle) * r;
    shape.add(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 8), topping, x, 0.022 + up * Math.cos(tilt + Math.PI / 2), 0.12 + up * 0.36, tilt);
  }
  return shape.build();
}

const BUILDERS: Partial<Record<StoreKind, (index: number) => THREE.BufferGeometry>> = { glove, bat, grocery, jewelry, pizza, mechanic };

export function itemGeometry(kind: StoreKind, index: number): THREE.BufferGeometry {
  const key = `${kind}:${index}`;
  const found = cache.get(key);
  if (found) return found;
  const geometry = (BUILDERS[kind] ?? grocery)(index);
  cache.set(key, geometry);
  return geometry;
}

export const itemMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.06 });
export const jewelMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.75, emissive: '#ffffff', emissiveIntensity: 0.12 });
