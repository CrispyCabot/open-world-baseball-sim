import { FACILITY_MIN_TIER, tierIndex, type Facility, type StadiumTier } from '@owbs/shared';
import * as THREE from 'three';
import { haloTexture, signTexture } from './canvases.js';
import type { FacilityStyle } from './FacilityStyle.js';
import type { LightRig } from './LightRig.js';
import type { ParkBuilder } from './ParkBuilder.js';
import { FACILITY_SPOTS, TIER_LOOKS } from './tiers.js';

export const FACILITY_BLURBS: Record<Facility, string> = {
  lights: 'Light towers round the field and a switch box behind home plate. They light the field at night.',
  dugouts: 'A covered dugout along both the first and third base lines.',
  weightRoom: 'Its own building in the left field corner, outside the field of play.',
  battingCages: 'Two netted batting cages in the right field corner, outside the field of play.',
  executiveOffices: 'An office building on the west plots. Its doors open in a later update.',
};

/** True when a facility can be bought at this tier. */
export function facilityAllowed(facility: Facility, tier: StadiumTier): boolean {
  return tierIndex(tier) >= tierIndex(FACILITY_MIN_TIER[facility]);
}

const FIELD_CENTRE = new THREE.Vector3(0, 0, 32);

function signFace(b: ParkBuilder, style: FacilityStyle, text: string, x: number, y: number, z: number, turn: number, width: number) {
  const frame = b.frame(x, z, turn);
  b.face(signTexture(text, style.trim, '#f4f1e8', style.font), 0, y, 0, width, width / 4, frame);
}

export function buildLights(b: ParkBuilder, tier: StadiumTier, on: boolean): LightRig {
  const look = TIER_LOOKS[tier];
  const style = look.facilities;
  const tower = b.paint(style.tower, 0.5, 0.5);
  const lamp = new THREE.MeshStandardMaterial({ color: '#f4f1e6', emissive: '#fff1cf', emissiveIntensity: 0, roughness: 0.3 });
  const halo = new THREE.SpriteMaterial({ map: haloTexture(), color: '#fff3d0', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const rig: LightRig = { lamp, halos: [], indicator: new THREE.MeshStandardMaterial({ color: '#2b2b2b' }), banks: [] };
  const height = style.towerHeight;
  for (const [x, z] of look.towers) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, height, 10), tower);
    pole.position.set(x, height / 2, z);
    b.add(pole);
    b.solid(x - 0.55, x + 0.55, 0, height, z - 0.55, z + 0.55);
    const frame = b.frame(x, z, Math.atan2(FIELD_CENTRE.x - x, FIELD_CENTRE.z - z), height);
    b.box(tower, 0, 1.1, 0, 5, 2.6, 0.35, 0, frame);
    b.box(tower, 0, -0.2, 0.6, 5, 0.12, 1.2, 0, frame);
    for (let row = 0; row < 2; row++) {
      for (let column = 0; column < 4; column++) b.box(lamp, -1.8 + column * 1.2, 0.5 + row * 1.2, 0.22, 1, 0.9, 0.12, 0, frame, false);
    }
    if (style.glow) b.box(b.glow(style.glow), 0, -0.4, 0, 1.4, 0.2, 1.4, 0, frame, false);
    const at = new THREE.Vector3(0, 1.1, 0.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), frame.rotation.y).add(frame.position);
    const sprite = new THREE.Sprite(halo);
    sprite.position.copy(at);
    sprite.scale.setScalar(11);
    sprite.visible = on;
    b.group.add(sprite);
    rig.halos.push(sprite);
    rig.banks.push({ at, aim: FIELD_CENTRE.clone().setZ(z < 20 ? 24 : 46) });
  }

  const { x, z } = FACILITY_SPOTS.lightsSwitch;
  const panel = b.frame(x, z, 0);
  b.box(b.paint(style.frame, 0.5, 0.4), 0, 0.6, 0, 0.12, 1.2, 0.12, 0, panel);
  b.box(b.paint(style.wall, 0.6), 0, 1.45, 0, 0.8, 0.7, 0.3, 0, panel);
  b.box(b.paint(style.trim, 0.5), 0.22, 1.4, 0.2, 0.08, 0.32, 0.1, 0, panel);
  b.box(rig.indicator, -0.22, 1.62, 0.17, 0.14, 0.14, 0.04, 0, panel, false);
  b.face(signTexture('LIGHTS', style.trim, '#f4f1e8', style.font), 0, 2, 0.16, 0.8, 0.2, panel);
  b.solid(x - 0.45, x + 0.45, 0, 1.8, z - 0.25, z + 0.25);
  return rig;
}

export function buildDugouts(b: ParkBuilder, tier: StadiumTier) {
  const { facilities: style, dugout, palette } = TIER_LOOKS[tier];
  const length = dugout.to - dugout.from;
  const depth = dugout.depth;
  const along = (dugout.from + dugout.to) / 2;
  const out = dugout.out + depth / 2;
  const wall = b.paint(style.wall);
  const roof = b.paint(style.roof, 0.6);
  const trim = b.paint(style.trim, 0.6);
  const bench = b.paint(style.frame, 0.6, 0.3);
  for (const side of [-1, 1]) {
    const x = side * Math.SQRT1_2 * (along + out);
    const z = Math.SQRT1_2 * (along - out);
    const frame = b.frame(x, z, -side * (Math.PI / 4));
    const back = -depth / 2;
    b.box(b.paint(palette.concrete), 0, 0.03, 0, length, 0.06, depth, 0, frame, false);
    b.box(wall, 0, 1.2, back + 0.12, length, 2.4, 0.25, 0, frame);
    b.solidIn(frame, -length / 2, length / 2, 0, 2.4, back, back + 0.25);
    for (const end of [-1, 1]) {
      b.box(wall, end * (length / 2 - 0.12), 1.2, 0, 0.25, 2.4, depth, 0, frame);
      b.solidIn(frame, end * (length / 2) - 0.25, end * (length / 2) + 0.25, 0, 2.4, back, -back);
    }
    b.box(roof, 0, 2.5, 0.1, length + 0.4, 0.2, depth + 0.5, 0, frame);
    b.box(style.glow ? b.glow(style.glow) : trim, 0, 2.42, depth / 2 + 0.36, length + 0.4, 0.14, 0.06, 0, frame, false);
    b.box(bench, 0, 0.45, back + 0.6, length - 1, 0.1, 0.45, 0, frame);
    b.box(trim, 0, 0.5, depth / 2 - 0.1, length - 2.4, 1, 0.2, 0, frame);
    b.solidIn(frame, -length / 2 + 1.2, length / 2 - 1.2, 0, 1, depth / 2 - 0.25, depth / 2);
  }
}

export function buildWeightRoom(b: ParkBuilder, tier: StadiumTier) {
  const style = TIER_LOOKS[tier].facilities;
  const { x0, x1, z0, z1 } = FACILITY_SPOTS.weightRoom;
  const height = 4.6;
  b.block(b.paint(style.wall), x0, x1, 0, height, z0, z1);
  b.block(b.paint(style.roof, 0.6), x0 - 0.3, x1 + 0.3, height, height + 0.3, z0 - 0.3, z1 + 0.3, false);
  b.block(b.paint(style.glass, 0.2, 0.3), x0 - 0.04, x1 + 0.04, 1.6, 3, z0 + 1, z1 - 1, false);
  b.block(style.glow ? b.glow(style.glow) : b.paint(style.trim, 0.6), x0 - 0.06, x1 + 0.06, height - 0.4, height - 0.15, z0 - 0.06, z1 + 0.06, false);
  b.block(b.paint('#2d3034', 0.5), x0 + 3, x0 + 6.4, 0, 3, z0 - 0.05, z0, false);
  signFace(b, style, 'WEIGHT ROOM', (x0 + x1) / 2, 3.65, z0 - 0.08, Math.PI, 5.6);
}

export function buildBattingCages(b: ParkBuilder, tier: StadiumTier) {
  const style = TIER_LOOKS[tier].facilities;
  const { x0, x1, z0, z1 } = FACILITY_SPOTS.battingCages;
  const height = 3.6;
  const frame = b.paint(style.frame, 0.5, 0.4);
  const net = new THREE.MeshStandardMaterial({
    color: style.net,
    emissive: style.glow ?? '#000000',
    emissiveIntensity: style.glow ? 0.6 : 0,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), b.paint(style.turf, 1));
  floor.position.set((x0 + x1) / 2, 0.01, (z0 + z1) / 2);
  b.add(floor, b.group, false);
  const mid = (z0 + z1) / 2;
  for (const z of [z0, mid, z1]) {
    for (let x = x0; x <= x1 + 0.01; x += 3) b.block(frame, x - 0.06, x + 0.06, 0, height, z - 0.06, z + 0.06, false);
    b.block(frame, x0, x1, height - 0.08, height, z - 0.05, z + 0.05, false);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, height), net);
    side.position.set((x0 + x1) / 2, height / 2, z);
    b.add(side, b.group, false);
  }
  for (const x of [x0, x1]) {
    const end = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, height), net);
    end.position.set(x, height / 2, mid);
    end.rotation.y = Math.PI / 2;
    b.add(end, b.group, false);
  }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), net);
  top.position.set((x0 + x1) / 2, height, mid);
  b.add(top, b.group, false);
  for (const z of [(z0 + mid) / 2, (mid + z1) / 2]) {
    b.block(b.paint(style.trim, 0.5), x1 - 1.6, x1 - 0.8, 0, 1.2, z - 0.4, z + 0.4, false);
    b.block(b.paint('#f1eee6'), x0 + 1.2, x0 + 1.63, 0.01, 0.02, z - 0.22, z + 0.22, false);
  }
  b.solid(x0 - 0.1, x1 + 0.1, 0, height, z0 - 0.1, z0 + 0.1);
  b.solid(x0 - 0.1, x1 + 0.1, 0, height, z1 - 0.1, z1 + 0.1);
  b.solid(x0 - 0.1, x0 + 0.1, 0, height, z0, z1);
  b.solid(x1 - 0.1, x1 + 0.1, 0, height, z0, z1);
  signFace(b, style, 'BATTING CAGES', (x0 + x1) / 2, height + 0.7, z0 - 0.12, Math.PI, 5);
}

/** The offices' front door, where a prompt says what is coming; field space. */
export const OFFICE_DOOR = new THREE.Vector3(FACILITY_SPOTS.executiveOffices.x1 + 0.8, 0, (FACILITY_SPOTS.executiveOffices.z0 + FACILITY_SPOTS.executiveOffices.z1) / 2);

export function buildExecutiveOffices(b: ParkBuilder, tier: StadiumTier) {
  const style = TIER_LOOKS[tier].facilities;
  const { x0, x1, z0, z1 } = FACILITY_SPOTS.executiveOffices;
  const height = tier === 'minorLeagues' ? 10.5 : 14;
  const floors = Math.round(height / 3.5);
  b.block(b.paint(style.wall), x0, x1, 0, height, z0, z1);
  b.block(b.paint(style.roof, 0.6), x0 - 0.3, x1 + 0.3, height, height + 0.35, z0 - 0.3, z1 + 0.3, false);
  const glass = b.paint(style.glass, 0.15, 0.4);
  for (let floor = 0; floor < floors; floor++) {
    const y = floor * 3.5 + 1.1;
    b.block(glass, x0 - 0.04, x1 + 0.04, y, y + 1.6, z0 + 0.8, z1 - 0.8, false);
  }
  b.block(style.glow ? b.glow(style.glow) : b.paint(style.trim, 0.6), x0 - 0.06, x1 + 0.06, height - 0.5, height - 0.2, z0 - 0.06, z1 + 0.06, false);
  const door = OFFICE_DOOR.z;
  b.block(b.paint('#1e2226', 0.3, 0.3), x1, x1 + 0.06, 0, 2.8, door - 1.3, door + 1.3, false);
  b.block(b.paint(style.trim, 0.6), x1, x1 + 1.6, 3.1, 3.35, door - 2, door + 2, false);
  signFace(b, style, 'EXECUTIVE OFFICES', x1 + 0.1, 4.4, door, Math.PI / 2, 7);
}
