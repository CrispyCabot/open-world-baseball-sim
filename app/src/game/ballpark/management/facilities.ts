import { FACILITY_MIN_TIER, tierIndex, type Facility, type StadiumTier } from '@owbs/shared';
import * as THREE from 'three';
import { signTexture } from './canvases.js';
import type { FacilityStyle } from './FacilityStyle.js';
import type { ParkBuilder } from './ParkBuilder.js';
import type { OfficeRoom } from './OfficeRoom.js';
import { CAGE_DOOR, buildBench, buildTreadmill, cageSpots, weightRoomSpots } from '../../training/equipment.js';
import type { TrainingSpot } from '../../training/TrainingSpot.js';
import { TIER_LOOKS } from './tiers.js';

export const FACILITY_BLURBS: Record<Facility, string> = {
  lights: 'Light towers round the field and a switch box behind home plate. They light the field at night, and grow taller and brighter with every park upgrade.',
  dugouts: 'A walk-in dugout along both the first and third base lines, each with a bench and a bat in its rack.',
  weightRoom: 'A walk-in gym in foul territory down the third base line, inside the walls: a bench press for Strength and a treadmill for Speed.',
  battingCages: 'Two netted batting cages in foul territory down the first base line, inside the walls, where a pitching machine trains Contact.',
  executiveOffices: 'An office building behind right-center field, Minor Leagues and up. Walk in through the front door to run the team from its own desk.',
  autoLights: 'A timer in the switch box that turns the lights on at dusk and off at dawn. Needs the lights.',
  bullpen: 'A walled bullpen past the outfield fence, High School and up: a regulation 60.5 ft mound and plate with a bot catcher, where pitching to the glove trains Control.',
};

/** True when a facility can be bought at this tier. */
export function facilityAllowed(facility: Facility, tier: StadiumTier): boolean {
  return tierIndex(tier) >= tierIndex(FACILITY_MIN_TIER[facility]);
}

function signFace(b: ParkBuilder, style: FacilityStyle, text: string, x: number, y: number, z: number, turn: number, width: number) {
  const frame = b.frame(x, z, turn);
  b.face(signTexture(text, style.trim, '#f4f1e8', style.font), 0, y, 0, width, width / 4, frame);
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
  const centerZ = (z0 + z1) / 2;
  for (const x of [x0, mid, x1]) {
    for (let z = z0; z <= z1 + 0.01; z += 3) b.block(frame, x - 0.06, x + 0.06, 0, height, z - 0.06, z + 0.06, false);
    b.block(frame, x - 0.05, x + 0.05, height - 0.08, height, z0, z1, false);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, height), net);
    side.position.set(x, height / 2, centerZ);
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
  top.position.set(mid, height, centerZ);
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
