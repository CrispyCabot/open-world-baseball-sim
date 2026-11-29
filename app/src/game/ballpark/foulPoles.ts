import * as THREE from 'three';
import { FENCE_HEIGHT, FOUL_ANGLE, fenceReach, foulPole } from './field.js';
import type { FoulPoleStyle } from './FoulPoleStyle.js';

export const PLAIN_POLE: FoulPoleStyle = { height: 12, radius: 0.15, paint: '#e3c25a', fin: 0, top: 'none', glow: null, bands: 0 };
export const PAINTED_POLE: FoulPoleStyle = { height: 14, radius: 0.18, paint: '#f4cc2c', fin: 0, top: 'ball', glow: null, bands: 0 };
export const SCREEN_POLE: FoulPoleStyle = { height: 16, radius: 0.22, paint: '#f6cf1f', fin: 0.8, top: 'ball', glow: null, bands: 0 };
export const TALL_SCREEN_POLE: FoulPoleStyle = { height: 19, radius: 0.26, paint: '#f7d01a', fin: 1, top: 'ball', glow: null, bands: 0 };
export const LIT_POLE: FoulPoleStyle = { height: 25, radius: 0.32, paint: '#f8d21c', fin: 1.3, top: 'lamp', glow: '#fff3c4', bands: 1 };
export const GLOW_POLE: FoulPoleStyle = { height: 29, radius: 0.34, paint: '#bff9ff', fin: 1.4, top: 'beacon', glow: '#38f0ff', bands: 6 };

const CLEARANCE_STEP = 0.05;

/** How far past the fence point to stand a pole down its line so that it clears a wall of the given thickness. */
function clearance(side: number, radius: number, thickness: number): number {
  const spot = foulPole(side);
  const out = new THREE.Vector2(side * Math.SQRT1_2, Math.SQRT1_2);
  const reach = radius + thickness / 2 + 0.05;
  for (let d = 0; d < 6; d += CLEARANCE_STEP) {
    let clear = true;
    for (let k = 0; k < 16 && clear; k++) {
      const x = spot.x + out.x * d + Math.sin((k / 16) * Math.PI * 2) * reach;
      const z = spot.y + out.y * d + Math.cos((k / 16) * Math.PI * 2) * reach;
      if (Math.hypot(x, z) <= fenceReach(x, z) + 0.01) clear = false;
    }
    if (clear) return d;
  }
  return reach * 2;
}

/** The two foul poles, centered on the foul lines just behind the wall; returns their meshes and the footprint of each pole. */
export function buildFoulPoles(style: FoulPoleStyle, thickness: number): { group: THREE.Group; footprints: THREE.Vector2[] } {
  const group = new THREE.Group();
  const footprints: THREE.Vector2[] = [];
  const glowing = style.top === 'beacon';
  const paint = new THREE.MeshStandardMaterial({
    color: style.paint,
    roughness: 0.45,
    metalness: 0.2,
    emissive: glowing && style.glow ? style.glow : '#000000',
    emissiveIntensity: glowing ? 0.9 : 0,
  });
  const glow = style.glow ? new THREE.MeshBasicMaterial({ color: style.glow }) : paint;
  const screen = new THREE.MeshStandardMaterial({
    color: style.paint,
    emissive: glowing && style.glow ? style.glow : '#000000',
    emissiveIntensity: glowing ? 0.7 : 0,
    transparent: true,
    opacity: glowing ? 0.4 : 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const { height, radius, fin } = style;
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number, shadows = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  for (const side of [-1, 1]) {
    const d = clearance(side, radius, thickness);
    const spot = foulPole(side).addScaledVector(new THREE.Vector2(side * Math.SQRT1_2, Math.SQRT1_2), d);
    footprints.push(spot);
    const frame = new THREE.Group();
    frame.position.set(spot.x, 0, spot.y);
    frame.rotation.y = side * FOUL_ANGLE;
    group.add(frame);
    add(new THREE.CylinderGeometry(radius * 0.8, radius, height, 14), paint, frame, 0, height / 2, 0);
    add(new THREE.CylinderGeometry(radius * 1.9, radius * 2.2, 0.5, 14), paint, frame, 0, 0.25, 0);
    const span = height - FENCE_HEIGHT;
    for (let n = 0; n < style.bands; n++) {
      const y = FENCE_HEIGHT + (span * (n + 1)) / (style.bands + 1);
      add(new THREE.CylinderGeometry(radius * 1.15, radius * 1.15, 0.3, 14), glow, frame, 0, y, 0, false);
    }
    if (fin > 0) {
      const x = -side;
      const bottom = FENCE_HEIGHT + 1.2;
      const top = height - (style.top === 'none' ? 0.4 : 1.4);
      const center = x * (radius + fin / 2);
      const bar = 0.07;
      add(new THREE.PlaneGeometry(fin, top - bottom), screen, frame, center, (top + bottom) / 2, 0, false);
      add(new THREE.BoxGeometry(bar, top - bottom, bar), glowing ? glow : paint, frame, x * (radius + fin), (top + bottom) / 2, 0);
      for (const y of [bottom, top]) add(new THREE.BoxGeometry(fin, bar, bar), glowing ? glow : paint, frame, center, y, 0);
    }
    if (style.top === 'ball') add(new THREE.SphereGeometry(radius * 1.6, 12, 8), paint, frame, 0, height + radius, 0);
    if (style.top === 'lamp') {
      add(new THREE.CylinderGeometry(radius * 1.7, radius * 1.4, 0.5, 14), paint, frame, 0, height - 0.6, 0);
      add(new THREE.CylinderGeometry(radius * 1.5, radius * 1.5, 0.9, 14), glow, frame, 0, height + 0.1, 0, false);
      add(new THREE.ConeGeometry(radius * 1.8, 0.6, 14), paint, frame, 0, height + 0.85, 0);
    }
    if (style.top === 'beacon') {
      add(new THREE.OctahedronGeometry(radius * 2.4), glow, frame, 0, height + radius * 2.6, 0, false);
      add(new THREE.TorusGeometry(radius * 3, 0.06, 6, 24).rotateX(Math.PI / 2), glow, frame, 0, height + radius * 2.6, 0, false);
    }
  }
  return { group, footprints };
}
