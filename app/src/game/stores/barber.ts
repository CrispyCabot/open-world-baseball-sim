import * as THREE from 'three';
import type { InteriorBuilder } from '../buildings/InteriorBuilder.js';
import { interiorGlow, interiorPaint } from '../buildings/interiorMaterials.js';
import type { StoreFrontPlan } from '../buildings/StoreFrontPlan.js';

/** Barber chairs facing mirrors on the back wall, a waiting bench, a checked floor and a striped pole by the door. */
export function dressBarber(builder: InteriorBuilder, store: StoreFrontPlan, y: number) {
  const { rect, facing } = store;
  const back = facing > 0 ? rect.s0 : rect.s1;
  const front = facing > 0 ? rect.s1 : rect.s0;
  const v0 = rect.v0 + 0.1;
  const v1 = rect.v1 - 0.1;
  const tiles = [interiorPaint('#efece6', 0.5), interiorPaint('#26282b', 0.5)];
  const size = 0.6;
  const s0 = Math.min(back, front) + 0.1;
  const s1 = Math.max(back, front) - 0.2;
  for (let s = s0, i = 0; s < s1 - 0.01; s += size, i++) {
    for (let v = v0, j = 0; v < v1 - 0.01; v += size, j++) {
      const tile = tiles[(i + j) % 2];
      if (tile) builder.floor(tile, s, Math.min(s + size, s1), v, Math.min(v + size, v1), y + 0.03);
    }
  }

  const leather = interiorPaint('#8f1f24', 0.45, 0, 0.12);
  const chrome = interiorPaint('#c9ced3', 0.25, 0.6);
  const mirror = interiorPaint('#dfe8ee', 0.1, 0.6, 0.3);
  const wood = interiorPaint('#6b4a30', 0.6);
  const out = facing;
  const span = v1 - v0;
  const count = Math.max(1, Math.min(3, Math.floor((span - 0.8) / 1.5)));
  for (let n = 0; n < count; n++) {
    const v = v0 + ((n + 0.5) * span) / count;
    const face = back + out * 0.05;
    builder.block(mirror, Math.min(face, face + out * 0.03), Math.max(face, face + out * 0.03), y + 1.1, y + 2.1, v - 0.45, v + 0.45, false);
    const shelf = back + out * 0.25;
    builder.block(wood, Math.min(back, shelf), Math.max(back, shelf), y + 0.85, y + 0.9, v - 0.55, v + 0.55);
    const seat = back + out * 1.2;
    builder.block(chrome, seat - 0.12, seat + 0.12, y, y + 0.45, v - 0.12, v + 0.12, false);
    builder.block(leather, seat - 0.28, seat + 0.28, y + 0.45, y + 0.6, v - 0.28, v + 0.28);
    const rest = seat - out * 0.24;
    builder.block(leather, Math.min(rest, rest - out * 0.1), Math.max(rest, rest - out * 0.1), y + 0.6, y + 1.35, v - 0.26, v + 0.26, false);
    builder.block(chrome, seat - 0.28, seat + 0.28, y + 0.62, y + 0.68, v - 0.32, v - 0.27, false);
    builder.block(chrome, seat - 0.28, seat + 0.28, y + 0.62, y + 0.68, v + 0.27, v + 0.32, false);
    const foot = seat + out * 0.45;
    builder.block(chrome, foot - 0.1, foot + 0.1, y + 0.12, y + 0.16, v - 0.2, v + 0.2, false);
  }

  const pole = new THREE.Group();
  const white = interiorPaint('#f4f2ee', 0.4, 0, 0.25);
  const red = interiorGlow('#c8102e');
  const blue = interiorGlow('#1f4fa8');
  for (let n = 0; n < 6; n++) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 10), n % 3 === 0 ? red : n % 3 === 1 ? white : blue);
    band.position.y = n * 0.1;
    pole.add(band);
  }
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 6), chrome);
  cap.position.y = 0.58;
  pole.add(cap);
  builder.place(pole, front - out * 0.35, y + 1.6, rect.v0 + 0.6);
}
