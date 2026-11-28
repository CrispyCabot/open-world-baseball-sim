import { FACILITY_MIN_TIER, tierIndex, type Facility, type StadiumTier } from '@owbs/shared';
import * as THREE from 'three';
import { haloTexture, signTexture } from './canvases.js';
import type { FacilityStyle } from './FacilityStyle.js';
import type { LightRig } from './LightRig.js';
import type { ParkBuilder } from './ParkBuilder.js';
import type { BatRack } from '../BatRack.js';
import { CENTRE_FIELD } from '../field.js';
import type { OfficeRoom } from './OfficeRoom.js';
import { CAGE_DOOR, buildBench, buildTreadmill, cageSpots, weightRoomSpots } from '../../training/equipment.js';
import type { TrainingSpot } from '../../training/TrainingSpot.js';
import { LIGHTS_SWITCH, TIER_LOOKS } from './tiers.js';

export const FACILITY_BLURBS: Record<Facility, string> = {
  lights: 'Light towers round the field and a switch box behind home plate. They light the field at night.',
  dugouts: 'A walk-in dugout along both the first and third base lines, each with a bench and a bat in its rack.',
  weightRoom: 'A walk-in gym in foul territory down the third base line, inside the walls: a bench press for Strength and a treadmill for Speed.',
  battingCages: 'Two netted batting cages in foul territory down the first base line, inside the walls, where a pitching machine trains Contact.',
  executiveOffices: 'An office building behind right-centre field, Minor Leagues and up. Walk in through the front door.',
};

/** True when a facility can be bought at this tier. */
export function facilityAllowed(facility: Facility, tier: StadiumTier): boolean {
  return tierIndex(tier) >= tierIndex(FACILITY_MIN_TIER[facility]);
}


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
  const centre = new THREE.Vector3(0, 0, CENTRE_FIELD.z * 0.6);
  for (const [x, z] of look.towers) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, height, 10), tower);
    pole.position.set(x, height / 2, z);
    b.add(pole);
    b.solid(x - 0.55, x + 0.55, 0, height, z - 0.55, z + 0.55);
    const frame = b.frame(x, z, Math.atan2(centre.x - x, centre.z - z), height);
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
    rig.banks.push({ at, aim: centre.clone().setZ(z < 20 ? 24 : CENTRE_FIELD.z * 0.85) });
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

const DUGOUT_HEIGHT = 2.6;
const DUGOUT_FLOOR = 0.15;

/** Walk-in dugouts with an open front onto the field, a raised floor, a bench, a roof and a bat rack; returns the racks. */
export function buildDugouts(b: ParkBuilder, tier: StadiumTier): BatRack[] {
  const { facilities: style, dugout, palette } = TIER_LOOKS[tier];
  const length = dugout.to - dugout.from;
  const depth = dugout.depth;
  const along = (dugout.from + dugout.to) / 2;
  const out = dugout.out + depth / 2;
  const wall = b.paint(style.wall);
  const roof = b.paint(style.roof, 0.6);
  const trim = b.paint(style.trim, 0.6);
  const bench = b.paint(style.frame, 0.6, 0.3);
  const wood = b.paint('#8a5a35', 0.8);
  const floor = b.paint(palette.concrete);
  const half = length / 2;
  const back = -depth / 2;
  const racks: BatRack[] = [];
  for (const side of [-1, 1]) {
    const x = side * Math.SQRT1_2 * (along + out);
    const z = Math.SQRT1_2 * (along - out);
    const frame = b.frame(x, z, -side * (Math.PI / 4));
    b.box(floor, 0, DUGOUT_FLOOR / 2, 0, length, DUGOUT_FLOOR, depth, 0, frame);
    b.solidIn(frame, -half + 0.25, half - 0.25, 0, DUGOUT_FLOOR, back + 0.25, -back);
    b.box(wall, 0, DUGOUT_HEIGHT / 2, back + 0.12, length, DUGOUT_HEIGHT, 0.25, 0, frame);
    b.solidIn(frame, -half, half, 0, DUGOUT_HEIGHT, back, back + 0.25);
    for (const end of [-1, 1]) {
      b.box(wall, end * (half - 0.12), DUGOUT_HEIGHT / 2, 0, 0.25, DUGOUT_HEIGHT, depth, 0, frame);
      b.solidIn(frame, end * half - 0.25, end * half, 0, DUGOUT_HEIGHT, back, -back);
    }
    b.box(roof, 0, DUGOUT_HEIGHT + 0.12, 0.15, length + 0.4, 0.25, depth + 0.6, 0, frame);
    b.solidIn(frame, -half, half, DUGOUT_HEIGHT, DUGOUT_HEIGHT + 0.25, back, -back + 0.3);
    b.box(style.glow ? b.glow(style.glow) : trim, 0, DUGOUT_HEIGHT + 0.04, -back + 0.46, length + 0.4, 0.14, 0.06, 0, frame, false);
    const seat = DUGOUT_FLOOR + 0.42;
    b.box(bench, 1.2, seat - 0.05, back + 0.55, length - 3.4, 0.1, 0.5, 0, frame);
    b.solidIn(frame, -half + 2.9, half - 0.5, 0, seat, back + 0.3, back + 0.8);
    const railHalf = length / 4;
    b.box(trim, 0, DUGOUT_FLOOR + 0.95, -back - 0.1, railHalf * 2, 0.08, 0.08, 0, frame);
    for (const post of [-railHalf, 0, railHalf]) b.box(trim, post, DUGOUT_FLOOR + 0.48, -back - 0.1, 0.08, 0.95, 0.08, 0, frame);
    b.solidIn(frame, -railHalf, railHalf, 0, DUGOUT_FLOOR + 1, -back - 0.15, -back - 0.05);
    const rackX = -half + 1.2;
    const rackZ = back + 0.55;
    b.box(wood, rackX, DUGOUT_FLOOR + 0.04, rackZ, 1, 0.08, 0.35, 0, frame);
    b.box(wood, rackX, DUGOUT_FLOOR + 0.95, rackZ - 0.12, 1, 0.1, 0.12, 0, frame);
    for (const leg of [-0.45, 0.45]) b.box(wood, rackX + leg, DUGOUT_FLOOR + 0.5, rackZ - 0.12, 0.08, 1, 0.08, 0, frame);
    b.solidIn(frame, rackX - 0.5, rackX + 0.5, 0, DUGOUT_FLOOR + 1, rackZ - 0.2, rackZ + 0.18);
    frame.updateMatrix();
    racks.push({ at: new THREE.Vector3(rackX, DUGOUT_FLOOR + 0.08, rackZ + 0.05).applyMatrix4(frame.matrix), heading: frame.rotation.y });
  }
  return racks;
}

const ROOM_WALL = 0.25;
const ROOM_HEIGHT = 4.6;
const ROOM_DOOR_WIDTH = 2;
const ROOM_DOOR_HEIGHT = 2.8;

/** A walk-in gym with its door on the west (x0) side, a bench press and a treadmill; returns their training spots. */
export function buildWeightRoom(b: ParkBuilder, tier: StadiumTier): TrainingSpot[] {
  const { facilities: style, spots } = TIER_LOOKS[tier];
  const area = spots.weightRoom;
  const { x0, x1, z0, z1 } = area;
  const height = ROOM_HEIGHT;
  const t = ROOM_WALL;
  const wall = b.paint(style.wall);
  const door = (z0 + z1) / 2;
  const gap = ROOM_DOOR_WIDTH / 2;
  b.block(wall, x1 - t, x1, 0, height, z0, z1);
  b.block(wall, x0, x1, 0, height, z0, z0 + t);
  b.block(wall, x0, x1, 0, height, z1 - t, z1);
  b.block(wall, x0, x0 + t, 0, height, z0, door - gap);
  b.block(wall, x0, x0 + t, 0, height, door + gap, z1);
  b.block(wall, x0, x0 + t, ROOM_DOOR_HEIGHT, height, door - gap, door + gap);
  b.block(b.paint(style.roof, 0.6), x0 - 0.3, x1 + 0.3, height, height + 0.3, z0 - 0.3, z1 + 0.3);
  b.block(b.paint('#3a3d40', 0.95), x0 + t, x1 - t, 0.005, 0.03, z0 + t, z1 - t, false);
  b.block(b.glow('#fff4dc'), (x0 + x1) / 2 - 1.5, (x0 + x1) / 2 + 1.5, height - 0.08, height - 0.01, door - 0.4, door + 0.4, false);
  const glass = b.paint(style.glass, 0.2, 0.3);
  for (const z of [z0 - 0.04, z1]) b.block(glass, x0 + 1, x1 - 1, 1.6, 3, z, z + 0.04, false);
  b.block(glass, x1, x1 + 0.04, 1.6, 3, z0 + 1, z1 - 1, false);
  b.block(style.glow ? b.glow(style.glow) : b.paint(style.trim, 0.6), x0 - 0.06, x1 + 0.06, height - 0.4, height - 0.15, z0 - 0.06, z1 + 0.06, false);
  const doorFrame = b.paint('#2d3034', 0.5);
  b.block(doorFrame, x0 - 0.08, x0, 0, ROOM_DOOR_HEIGHT + 0.12, door - gap - 0.12, door - gap, false);
  b.block(doorFrame, x0 - 0.08, x0, 0, ROOM_DOOR_HEIGHT + 0.12, door + gap, door + gap + 0.12, false);
  b.block(doorFrame, x0 - 0.08, x0, ROOM_DOOR_HEIGHT, ROOM_DOOR_HEIGHT + 0.12, door - gap, door + gap, false);
  signFace(b, style, 'WEIGHT ROOM', x0 - 0.08, 3.85, door, -Math.PI / 2, 5.6);

  const stations = weightRoomSpots(area);
  for (const spot of stations) {
    if (spot.station === 'bench') buildBench(b, spot, style.frame, style.trim);
    else buildTreadmill(b, spot, style.frame, style.glow ?? '#7fe0c4');
  }
  const rack = b.paint(style.frame, 0.5, 0.5);
  const iron = b.paint('#26282b', 0.4, 0.7);
  b.block(rack, x1 - t - 0.6, x1 - t, 0, 0.8, door - 1.4, door + 1.4);
  for (let n = 0; n < 6; n++) {
    const z = door - 1.15 + n * 0.46;
    b.block(iron, x1 - t - 0.5, x1 - t - 0.1, 0.8, 0.92, z - 0.09, z + 0.09, false);
  }
  return stations;
}

/** Two netted cages side by side, each a lane running out from home's end with a plate near it, a pitching machine at the far end and a door in the near net; returns their training spots. */
export function buildBattingCages(b: ParkBuilder, tier: StadiumTier): TrainingSpot[] {
  const { facilities: style, spots } = TIER_LOOKS[tier];
  const { x0, x1, z0, z1 } = spots.battingCages;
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
  const mid = (x0 + x1) / 2;
  const centreZ = (z0 + z1) / 2;
  for (const x of [x0, mid, x1]) {
    for (let z = z0; z <= z1 + 0.01; z += 3) b.block(frame, x - 0.06, x + 0.06, 0, height, z - 0.06, z + 0.06, false);
    b.block(frame, x - 0.05, x + 0.05, height - 0.08, height, z0, z1, false);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, height), net);
    side.position.set(x, height / 2, centreZ);
    side.rotation.y = Math.PI / 2;
    b.add(side, b.group, false);
  }
  const doors = [(x0 + mid) / 2, (mid + x1) / 2].map((cx) => [cx + CAGE_DOOR[0], cx + CAGE_DOOR[1]] as const);
  const doorless: [number, number][] = [];
  let from = x0 - 0.1;
  for (const [a, c] of doors) {
    doorless.push([from, a]);
    from = c;
  }
  doorless.push([from, x1 + 0.1]);
  const ends: [number, number, number][] = [...doorless.map(([a, c]): [number, number, number] => [Math.max(a, x0), Math.min(c, x1), z0]), [x0, x1, z1]];
  for (const [a, c, z] of ends) {
    const end = new THREE.Mesh(new THREE.PlaneGeometry(c - a, height), net);
    end.position.set((a + c) / 2, height / 2, z);
    b.add(end, b.group, false);
  }
  for (const [a, c] of doors) {
    for (const x of [a, c]) b.block(frame, x - 0.05, x + 0.05, 0, 2.4, z0 - 0.05, z0 + 0.05, false);
    b.block(frame, a, c, 2.35, 2.45, z0 - 0.05, z0 + 0.05, false);
    const over = new THREE.Mesh(new THREE.PlaneGeometry(c - a, height - 2.4), net);
    over.position.set((a + c) / 2, (height + 2.4) / 2, z0);
    b.add(over, b.group, false);
  }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), net);
  top.position.set(mid, height, centreZ);
  b.add(top, b.group, false);
  for (const x of [(x0 + mid) / 2, (mid + x1) / 2]) {
    b.block(b.paint(style.trim, 0.5), x - 0.4, x + 0.4, 0, 1.2, z1 - 1.6, z1 - 0.8, false);
    b.block(b.paint('#f1eee6'), x - 0.22, x + 0.22, 0.01, 0.02, z0 + 1.2, z0 + 1.63, false);
  }
  for (const [from, to] of doorless) b.solid(from, to, 0, height, z0 - 0.1, z0 + 0.1);
  b.solid(x0 - 0.1, x1 + 0.1, 0, height, z1 - 0.1, z1 + 0.1);
  b.solid(x0 - 0.1, x0 + 0.1, 0, height, z0, z1);
  b.solid(x1 - 0.1, x1 + 0.1, 0, height, z0, z1);
  signFace(b, style, 'BATTING CAGES', mid, height + 0.7, z0 - 0.12, Math.PI, 5);
  return cageSpots(spots.battingCages);
}

const OFFICE_WALL = 0.3;
const OFFICE_CEILING = 3.6;
const OFFICE_DOOR_WIDTH = 1.8;
const OFFICE_DOOR_HEIGHT = 2.5;

/** The offices: a building whose front door on its east side opens into one blank ground floor room with a ceiling light. */
export function buildExecutiveOffices(b: ParkBuilder, tier: StadiumTier): OfficeRoom {
  const { facilities: style, spots } = TIER_LOOKS[tier];
  const { x0, x1, z0, z1 } = spots.executiveOffices;
  const height = tier === 'minorLeagues' ? 10.5 : 14;
  const floors = Math.round(height / 3.5);
  const wall = b.paint(style.wall);
  const inside = b.paint('#dcd7cb', 0.9);
  const t = OFFICE_WALL;
  const door = (z0 + z1) / 2;
  const gap = OFFICE_DOOR_WIDTH / 2;
  b.block(wall, x0, x0 + t, 0, OFFICE_CEILING, z0, z1);
  b.block(wall, x0, x1, 0, OFFICE_CEILING, z0, z0 + t);
  b.block(wall, x0, x1, 0, OFFICE_CEILING, z1 - t, z1);
  b.block(wall, x1 - t, x1, 0, OFFICE_CEILING, z0, door - gap);
  b.block(wall, x1 - t, x1, 0, OFFICE_CEILING, door + gap, z1);
  b.block(wall, x1 - t, x1, OFFICE_DOOR_HEIGHT, OFFICE_CEILING, door - gap, door + gap);
  b.block(wall, x0, x1, OFFICE_CEILING, height, z0, z1);
  b.block(inside, x0 + t, x1 - t, 0.005, 0.03, z0 + t, z1 - t, false);
  for (const [a0, a1, c0, c1] of [
    [x0 + t, x0 + t + 0.02, z0 + t, z1 - t],
    [x0 + t, x1 - t, z0 + t, z0 + t + 0.02],
    [x0 + t, x1 - t, z1 - t - 0.02, z1 - t],
  ] as const) b.block(inside, a0, a1, 0.03, OFFICE_CEILING - 0.01, c0, c1, false);
  b.block(inside, x0 + t, x1 - t, OFFICE_CEILING - 0.02, OFFICE_CEILING - 0.005, z0 + t, z1 - t, false);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  b.block(b.glow('#fff4dc'), cx - 1.2, cx + 1.2, OFFICE_CEILING - 0.1, OFFICE_CEILING - 0.02, cz - 0.5, cz + 0.5, false);
  b.block(b.paint(style.roof, 0.6), x0 - 0.3, x1 + 0.3, height, height + 0.35, z0 - 0.3, z1 + 0.3, false);
  const glass = b.paint(style.glass, 0.15, 0.4);
  for (let floor = 1; floor < floors; floor++) {
    const y = floor * 3.5 + 1.1;
    b.block(glass, x0 - 0.04, x1 + 0.04, y, y + 1.6, z0 + 0.8, z1 - 0.8, false);
  }
  b.block(style.glow ? b.glow(style.glow) : b.paint(style.trim, 0.6), x0 - 0.06, x1 + 0.06, height - 0.5, height - 0.2, z0 - 0.06, z1 + 0.06, false);
  const frameColour = b.paint('#1e2226', 0.3, 0.3);
  b.block(frameColour, x1, x1 + 0.08, 0, OFFICE_DOOR_HEIGHT + 0.12, door - gap - 0.12, door - gap, false);
  b.block(frameColour, x1, x1 + 0.08, 0, OFFICE_DOOR_HEIGHT + 0.12, door + gap, door + gap + 0.12, false);
  b.block(frameColour, x1, x1 + 0.08, OFFICE_DOOR_HEIGHT, OFFICE_DOOR_HEIGHT + 0.12, door - gap, door + gap, false);
  b.block(b.paint(style.trim, 0.6), x1, x1 + 1.6, 3.1, 3.35, door - 2, door + 2, false);
  signFace(b, style, 'EXECUTIVE OFFICES', x1 + 0.1, 4.6, door, Math.PI / 2, 7);
  return {
    floor: { x0: x0 + t, x1: x1 - t, z0: z0 + t, z1: z1 - t },
    light: new THREE.Vector3(cx, OFFICE_CEILING - 0.4, cz),
  };
}
