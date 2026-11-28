import * as THREE from 'three';
import type { InteriorBuilder } from './InteriorBuilder.js';
import { interiorPaint } from './interiorMaterials.js';

export function plant(builder: InteriorBuilder, s: number, v: number, y: number, size = 1) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * size, 0.22 * size, 0.5 * size, 10), interiorPaint('#8a5a3c'));
  builder.place(pot, s, y + 0.25 * size, v);
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5 * size, 0), interiorPaint('#4f8a4a', 0.9, 0, 0.12));
  builder.place(leaves, s, y + 0.95 * size, v);
  builder.solid(s - 0.3 * size, s + 0.3 * size, y, y + 0.6 * size, v - 0.3 * size, v + 0.3 * size);
}

/** A bench along local s, seat facing +v when heading is 0. */
export function bench(builder: InteriorBuilder, s: number, v: number, y: number, along: boolean) {
  const wood = interiorPaint('#a0703f');
  const metal = interiorPaint('#3a3d42', 0.5, 0.4);
  const [w, d] = along ? [1.8, 0.5] : [0.5, 1.8];
  builder.block(wood, s - w / 2, s + w / 2, y + 0.42, y + 0.5, v - d / 2, v + d / 2);
  builder.block(metal, s - w / 2 + 0.05, s - w / 2 + 0.12, y, y + 0.42, v - d / 2 + 0.05, v + d / 2 - 0.05, false);
  builder.block(metal, s + w / 2 - 0.12, s + w / 2 - 0.05, y, y + 0.42, v - d / 2 + 0.05, v + d / 2 - 0.05, false);
}

/** Flat glowing panels in a line under a ceiling. */
export function ceilingLights(builder: InteriorBuilder, s: number, v0: number, v1: number, y: number, spacing = 4) {
  const glow = new THREE.MeshBasicMaterial({ color: '#fff6e0' });
  const count = Math.max(1, Math.floor((v1 - v0) / spacing));
  for (let n = 0; n < count; n++) {
    const v = v0 + ((n + 0.5) * (v1 - v0)) / count;
    builder.block(glow, s - 0.35, s + 0.35, y - 0.04, y, v - 0.6, v + 0.6, false);
  }
  return glow;
}
