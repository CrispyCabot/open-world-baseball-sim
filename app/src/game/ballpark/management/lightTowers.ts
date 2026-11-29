import type { StadiumTier } from '@owbs/shared';
import * as THREE from 'three';
import { CENTER_FIELD } from '../field.js';
import { haloTexture, signTexture } from './canvases.js';
import type { LightRig } from './LightRig.js';
import type { LightTowerStyle } from './LightTowerStyle.js';
import type { ParkBuilder } from './ParkBuilder.js';
import { LIGHTS_SWITCH, TIER_LOOKS } from './tiers.js';

/** Spacing of the lamps in a bank and the radius of each lens. */
const LAMP = 1.15;
const LENS = 0.42;
/** How far the bank face leans down toward the field. */
const TILT = 0.35;
const FORWARD = new THREE.Vector3(0, 0, 1);
const DOWN = new THREE.Vector3(0, -1, 0);
const BEAM_FOOT = 14;
const BEAM_GLOW = 0.11;

function cylinder(b: ParkBuilder, material: THREE.Material, top: number, bottom: number, height: number, sides: number, y: number, parent: THREE.Object3D, shadows = true) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, sides), material);
  mesh.position.y = y;
  return b.add(mesh, parent, shadows);
}

/** A straight bar from one point to another in the parent's space. */
function strut(b: ParkBuilder, material: THREE.Material, parent: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, thickness: number) {
  const along = new THREE.Vector3().subVectors(to, from);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickness, thickness, along.length()), material);
  mesh.position.addVectors(from, to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(FORWARD, along.normalize());
  b.add(mesh, parent);
}

/** Four tapering legs braced in X on every face, with a deck on top for the bank. */
function lattice(b: ParkBuilder, steel: THREE.Material, foot: THREE.Group, height: number, base: number, top: number) {
  const levels = Math.round(height / 5);
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const;
  const at = (corner: number, level: number) => {
    const [cx, cz] = corners[corner % 4] ?? [1, 1];
    const half = THREE.MathUtils.lerp(base, top, level / levels);
    return new THREE.Vector3(cx * half, (height * level) / levels, cz * half);
  };
  for (let c = 0; c < 4; c++) {
    strut(b, steel, foot, at(c, 0), at(c, levels), 0.3);
    for (let level = 0; level < levels; level++) {
      strut(b, steel, foot, at(c, level + 1), at(c + 1, level + 1), 0.14);
      strut(b, steel, foot, at(c, level), at(c + 1, level + 1), 0.1);
      strut(b, steel, foot, at(c + 1, level), at(c, level + 1), 0.1);
    }
  }
  b.box(steel, 0, height - 0.14, 0, top * 2 + 0.5, 0.12, top * 2 + 0.5, 0, foot);
}

/** Builds the mast in the tower's frame on the ground and returns the half width of its footprint. */
function mast(b: ParkBuilder, style: LightTowerStyle, foot: THREE.Group, steel: THREE.Material, glow: THREE.Material | null): number {
  const { height } = style;
  const concrete = b.paint('#9a968c');
  if (style.mast === 'wood') {
    cylinder(b, b.paint('#6b5236', 0.9), 0.16, 0.22, height, 8, height / 2, foot);
    return 0.3;
  }
  if (style.mast === 'pole') {
    cylinder(b, steel, 0.25, 0.42, height, 10, height / 2, foot);
    return 0.5;
  }
  if (style.mast === 'monopole') {
    b.box(concrete, 0, 0.25, 0, 1.8, 0.5, 1.8, 0, foot);
    cylinder(b, steel, 0.42, 0.8, height - 0.5, 14, height / 2 + 0.25, foot);
    const back = (y: number) => -THREE.MathUtils.lerp(0.8, 0.42, (y - 0.5) / (height - 0.5)) - 0.14;
    for (let y = 3; y < height - 2; y += 1.2) b.box(steel, 0, y, back(y), 0.5, 0.05, 0.05, 0, foot);
    for (const side of [-1, 1]) strut(b, steel, foot, new THREE.Vector3(side * 0.25, 2.5, back(2.5)), new THREE.Vector3(side * 0.25, height - 1.5, back(height - 1.5)), 0.06);
    return 0.9;
  }
  if (style.mast === 'lattice') {
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) b.box(concrete, x * 1.15, 0.2, z * 1.15, 0.7, 0.4, 0.7, 0, foot);
    lattice(b, steel, foot, height, 1.15, 0.65);
    return 1.5;
  }
  const radius = (y: number) => THREE.MathUtils.lerp(1.5, 0.55, y / height);
  cylinder(b, steel, 0.55, 1.5, height, 6, height / 2, foot);
  cylinder(b, steel, 0.95, 0.6, 1.4, 6, height - 0.7, foot);
  for (let n = 0; n < 3; n++) {
    const turn = (n * Math.PI * 2) / 3 + Math.PI / 6;
    b.box(steel, Math.sin(turn) * 1.55, height / 7, Math.cos(turn) * 1.55, 0.16, (height * 2) / 7, 1, turn, foot);
  }
  if (glow) for (let y = 6; y < height - 2; y += 7) cylinder(b, glow, radius(y) + 0.06, radius(y) + 0.06, 0.3, 6, y, foot, false);
  return 1.6;
}

/** The lamp bank on top of the mast, tilted down at the field; returns the middle of its face in the head's frame and its width. */
function bank(b: ParkBuilder, style: LightTowerStyle, head: THREE.Group, steel: THREE.Material, lamp: THREE.Material, glow: THREE.Material | null) {
  const housing = b.paint('#1d2024', 0.6, 0.3);
  const width = style.columns * LAMP + 0.4;
  const height = style.rows * LAMP + 0.4;
  const tilt = new THREE.Group();
  tilt.position.y = style.catwalk ? 0.6 : 0.25;
  tilt.rotation.x = TILT;
  head.add(tilt);
  b.box(steel, 0, tilt.position.y / 2, -0.15, 0.6, tilt.position.y + 0.1, 0.5, 0, head);
  b.box(housing, 0, height / 2, -0.26, width, height, 0.12, 0, tilt);
  for (const y of [0, height]) b.box(steel, 0, y, -0.12, width + 0.24, 0.16, 0.2, 0, tilt);
  for (const side of [-1, 1]) b.box(steel, side * (width / 2 + 0.04), height / 2, -0.12, 0.16, height + 0.16, 0.2, 0, tilt);
  const lens = new THREE.CylinderGeometry(LENS, LENS, 0.06, 12).rotateX(Math.PI / 2);
  for (let row = 0; row < style.rows; row++) {
    for (let column = 0; column < style.columns; column++) {
      const x = (column - (style.columns - 1) / 2) * LAMP;
      const y = 0.2 + (row + 0.5) * LAMP;
      b.box(housing, x, y, 0, LAMP - 0.12, LAMP - 0.12, 0.38, 0, tilt);
      const face = new THREE.Mesh(lens, lamp);
      face.position.set(x, y, 0.21);
      b.add(face, tilt, false);
    }
  }
  if (glow) {
    for (const y of [-0.12, height + 0.12]) b.box(glow, 0, y, 0, width + 0.24, 0.06, 0.24, 0, tilt, false);
  }
  tilt.updateMatrix();
  const brace = new THREE.Vector3(0, height * 0.6, -0.32).applyMatrix4(tilt.matrix);
  strut(b, steel, head, new THREE.Vector3(0, -2.2, -0.2), brace, 0.16);
  if (style.catwalk) {
    const deck = width + 0.6;
    b.box(steel, 0, 0.05, 0.9, deck, 0.1, 1.4, 0, head);
    for (const y of [0.6, 1.15]) b.box(steel, 0, y, 1.56, deck, 0.06, 0.06, 0, head);
    const posts = Math.ceil(deck / 1.5);
    for (let n = 0; n <= posts; n++) b.box(steel, -deck / 2 + (deck * n) / posts, 0.6, 1.56, 0.06, 1.1, 0.06, 0, head);
    if (glow) b.box(glow, 0, 0.0, 1.6, deck, 0.05, 0.05, 0, head, false);
  }
  return { face: new THREE.Vector3(0, height / 2, 0.3).applyMatrix4(tilt.matrix), width };
}

/** A soft cone from the bank down to where it aims, bright at the bank and fading to nothing, drawn additively. */
function beam(b: ParkBuilder, material: THREE.Material, from: THREE.Vector3, to: THREE.Vector3, top: number) {
  const along = new THREE.Vector3().subVectors(to, from);
  const length = along.length();
  const geometry = new THREE.CylinderGeometry(top, BEAM_FOOT, length, 20, 1, true).translate(0, -length / 2, 0);
  const position = geometry.getAttribute('position');
  const colours = new Float32Array(position.count * 3);
  for (let n = 0; n < position.count; n++) {
    const fade = (1 + position.getY(n) / length) ** 2 * BEAM_GLOW;
    colours.set([fade, fade * 0.97, fade * 0.9], n * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(from);
  mesh.quaternion.setFromUnitVectors(DOWN, along.normalize());
  b.add(mesh, b.group, false);
}

/** Light towers round the field that grow with the tier, and the switch box behind home. */
export function buildLights(b: ParkBuilder, tier: StadiumTier, on: boolean): LightRig {
  const look = TIER_LOOKS[tier];
  const style = look.facilities;
  const towers = look.lights;
  const steel = b.paint(style.tower, 0.5, 0.5);
  const glow = style.glow ? b.glow(style.glow) : null;
  const tint = style.glow ? '#e4f7ff' : '#fff1cf';
  const lamp = new THREE.MeshStandardMaterial({ color: '#f4f1e6', emissive: tint, emissiveIntensity: 0, roughness: 0.3 });
  const halo = new THREE.SpriteMaterial({ map: haloTexture(), color: tint, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const beams = towers.beam
    ? new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    : null;
  const rig: LightRig = { lamp, halos: [], beam: beams, indicator: new THREE.MeshStandardMaterial({ color: '#2b2b2b' }), banks: [] };
  const center = new THREE.Vector3(0, 0, CENTER_FIELD.z * 0.6);
  for (const [x, z] of look.towers) {
    const turn = Math.atan2(center.x - x, center.z - z);
    const reach = mast(b, towers, b.frame(x, z, turn), steel, glow);
    b.solid(x - reach, x + reach, 0, towers.height, z - reach, z + reach);
    const head = b.frame(x, z, turn, towers.height);
    const { face, width } = bank(b, towers, head, steel, lamp, glow);
    head.updateMatrix();
    const at = face.applyMatrix4(head.matrix);
    const aim = center.clone().setZ(z < 20 ? 24 : CENTER_FIELD.z * 0.85);
    const sprite = new THREE.Sprite(halo);
    sprite.position.copy(at);
    sprite.scale.setScalar(towers.halo);
    sprite.visible = on;
    b.group.add(sprite);
    rig.halos.push(sprite);
    if (beams) beam(b, beams, at, aim, width * 0.4);
    rig.banks.push({ at, aim });
  }

  const { x, z } = LIGHTS_SWITCH;
  const panel = b.frame(x, z, 0);
  b.box(b.paint(style.frame, 0.5, 0.4), 0, 0.6, 0, 0.12, 1.2, 0.12, 0, panel);
  b.box(b.paint(style.wall, 0.6), 0, 1.45, 0, 0.8, 0.7, 0.3, 0, panel);
  b.box(b.paint(style.trim, 0.5), 0.22, 1.4, 0.2, 0.08, 0.32, 0.1, 0, panel);
  b.box(rig.indicator, -0.22, 1.62, 0.17, 0.14, 0.14, 0.04, 0, panel, false);
  b.face(signTexture('LIGHTS', style.trim, '#f4f1e8', style.font), 0, 2, 0.16, 0.8, 0.2, panel);
  b.solid(x - 0.45, x + 0.45, 0, 1.8, z - 0.25, z + 0.25);
  return rig;
}
