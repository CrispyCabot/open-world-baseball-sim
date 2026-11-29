import { trainingFee } from '@owbs/shared';
import * as THREE from 'three';
import { HOME } from '../ballpark/field.js';
import { ParkBuilder } from '../ballpark/management/ParkBuilder.js';
import type { BuildingPlan } from '../buildings/BuildingPlan.js';
import { ceilingLights, plant } from '../buildings/decor.js';
import type { FloorPlan } from '../buildings/FloorPlan.js';
import { toWorld } from '../buildings/frame.js';
import type { InteriorBuilder } from '../buildings/InteriorBuilder.js';
import { interiorGlow, interiorPaint } from '../buildings/interiorMaterials.js';
import { INTERIOR_FLOOR, SHELL_WALL, SLAB } from '../buildings/planning.js';
import { bake } from '../bake.js';
import { BELT_HEIGHT, BAR_REST, buildBench, buildTreadmill } from '../training/equipment.js';
import type { TrainingSpot } from '../training/TrainingSpot.js';

const LANE_START = 3.4;
const LANE_HALF = 1.8;
const CAGE_HEIGHT = 3.3;
const NO_SPOTS: readonly TrainingSpot[] = [];

/** Places offsets given in a spot's own frame (x right, z ahead at local heading turn) into field space. */
function placer(plan: BuildingPlan, y: number, s: number, v: number, turn: number) {
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const at = (dx: number, dy: number, dz: number) => toWorld(plan.frame, s + dx * cos + dz * sin, v - dx * sin + dz * cos, y + dy).sub(HOME);
  return { at, heading: plan.frame.heading + turn };
}

function gymSpots(plan: BuildingPlan, floor: FloorPlan): TrainingSpot[] {
  const half = plan.frame.width / 2 - SHELL_WALL;
  const s = -half + 1.7;
  const bench = placer(plan, floor.y, s, 5, 0);
  const belt = placer(plan, floor.y, s, Math.min(9, floor.elevator.v0 - 2.2), 0);
  const fee = trainingFee('gym');
  return [
    { station: 'bench', position: bench.at(0, 0, 0), heading: bench.heading, exit: bench.at(0.85, 0, 0), view: { from: bench.at(2.3, 1.75, 0.8), at: bench.at(0, 0.75, -0.5) }, prop: bench.at(0, 0, 0).add(BAR_REST.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, bench.heading)), target: bench.at(0, 0, 0), fee },
    { station: 'treadmill', position: belt.at(0, BELT_HEIGHT, 0), heading: belt.heading, exit: belt.at(0.9, 0, 0), view: { from: belt.at(2.6, 1.8, -2), at: belt.at(0, 1, 0.1) }, prop: belt.at(0, BELT_HEIGHT, 0), target: belt.at(0, BELT_HEIGHT, 0), fee },
  ];
}

function laneLength(floor: FloorPlan): number {
  return Math.max(5, floor.elevator.v0 - 1.7 - LANE_START);
}

function cageSpots(plan: BuildingPlan, floor: FloorPlan): TrainingSpot[] {
  const lane = placer(plan, floor.y, 0, LANE_START, 0);
  const length = laneLength(floor);
  return [
    {
      station: 'cage',
      position: lane.at(0.98, 0, 1.465),
      heading: lane.heading - Math.PI / 2,
      exit: lane.at(0.98, 0, 0.9),
      view: { from: lane.at(-0.9, 1.8, 0.35), at: lane.at(0.3, 0.9, 6) },
      prop: lane.at(0, 1, length - 1.7),
      target: lane.at(0, 0.85, 1.615),
      fee: trainingFee('cages'),
    },
  ];
}

/** The stations of a gym or batting cage floor, in field space like the ballpark's own. */
export function hallSpots(plan: BuildingPlan, floor: FloorPlan): readonly TrainingSpot[] {
  if (floor.hall === 'gym') return gymSpots(plan, floor);
  if (floor.hall === 'cages') return cageSpots(plan, floor);
  return NO_SPOTS;
}

/** The machines, built with the ballpark's own equipment pieces and baked; colliders are in world space. */
export function buildHallEquipment(plan: BuildingPlan, floor: FloorPlan, spots: readonly TrainingSpot[]): ParkBuilder {
  const b = new ParkBuilder();
  const lift = floor.y - HOME.y;
  for (const spot of spots) {
    if (spot.station === 'bench') buildBench(b, { ...spot, position: spot.position.clone().setY(0) }, '#3a3d42', '#c0563f');
    if (spot.station === 'treadmill') buildTreadmill(b, spot, '#3a3d42', '#7fe0c4');
  }
  if (floor.hall === 'cages') {
    const lane = placer(plan, floor.y, 0, LANE_START, 0);
    const length = laneLength(floor);
    const frame = b.frame(lane.at(0, 0, 0).x, lane.at(0, 0, 0).z, lane.heading);
    const post = b.paint('#2d3034', 0.5, 0.4);
    const net = new THREE.MeshStandardMaterial({ color: '#1d1f22', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
    for (const x of [-LANE_HALF, LANE_HALF]) {
      for (let z = 0; z <= length + 0.01; z += 3) b.box(post, x, CAGE_HEIGHT / 2, Math.min(z, length), 0.1, CAGE_HEIGHT, 0.1, 0, frame);
      b.box(net, x, CAGE_HEIGHT / 2, length / 2, 0.01, CAGE_HEIGHT, length, 0, frame, false);
      b.solidIn(frame, x - 0.08, x + 0.08, 0, CAGE_HEIGHT, 0, length);
    }
    b.box(net, 0, CAGE_HEIGHT / 2, length, LANE_HALF * 2, CAGE_HEIGHT, 0.01, 0, frame, false);
    b.box(net, 0, CAGE_HEIGHT, length / 2, LANE_HALF * 2, 0.01, length, 0, frame, false);
    b.solidIn(frame, -LANE_HALF, LANE_HALF, 0, CAGE_HEIGHT, length - 0.08, length + 0.08);
    b.box(b.paint('#2f6b3a', 1), 0, 0.012, length / 2, LANE_HALF * 2, 0.02, length, 0, frame, false);
    b.box(b.paint('#f1eee6'), 0, 0.03, 1.415, 0.43, 0.01, 0.43, 0, frame, false);
    b.box(b.paint('#c58a2b', 0.5), 0, 0.6, length - 1.2, 0.8, 1.2, 0.8, 0, frame);
    b.solidIn(frame, -0.4, 0.4, 0, 1.2, length - 1.6, length - 0.8);
  }
  b.group.position.y += lift;
  for (const box of b.colliders) box.translate(new THREE.Vector3(0, lift, 0));
  bake(b.group);
  for (const child of b.group.children) child.traverse((mesh) => {
    if (mesh instanceof THREE.Mesh) mesh.castShadow = false;
  });
  return b;
}

/** Rubber floor, mirrors and a dumbbell rack for the gym; a reception desk and lights for both. */
export function dressHall(builder: InteriorBuilder, plan: BuildingPlan, floor: FloorPlan) {
  const half = plan.frame.width / 2 - SHELL_WALL;
  const y = floor.y;
  const depth = plan.frame.depth;
  const ceiling = y + INTERIOR_FLOOR - SLAB;
  const gym = floor.hall === 'gym';
  builder.floor(interiorPaint(gym ? '#2b2d30' : '#5d6166', 0.9), -half, half, SHELL_WALL, depth - SHELL_WALL, y + 0.02);
  const accent = interiorPaint(gym ? '#c0563f' : '#c58a2b', 0.6, 0, 0.3);
  for (const s of [-half, half - 0.03]) builder.block(accent, s, s + 0.03, y + 2.2, y + 2.4, SHELL_WALL, depth - SHELL_WALL, false);
  const desk = interiorPaint('#3a3d42', 0.5, 0.2);
  builder.block(desk, -half + 0.5, -half + 1.7, y, y + 1, SHELL_WALL + 1.1, SHELL_WALL + 1.7);
  builder.block(interiorGlow(gym ? '#c0563f' : '#c58a2b'), -half + 0.5, -half + 1.7, y + 0.85, y + 0.95, SHELL_WALL + 1.71, SHELL_WALL + 1.72, false);
  if (gym) {
    const mirror = interiorPaint('#dfe8ee', 0.1, 0.6, 0.3);
    builder.block(mirror, half - 0.05, half, y + 0.4, y + 2.1, 4, Math.min(depth - 4, floor.elevator.v0 - 1), false);
    const iron = interiorPaint('#26282b', 0.4, 0.7);
    const rack = interiorPaint('#8f969d', 0.4, 0.5);
    const rackV = 4.5;
    builder.block(rack, half - 0.7, half - 0.1, y, y + 0.8, rackV, rackV + 2.6);
    for (let n = 0; n < 6; n++) {
      const v = rackV + 0.25 + n * 0.42;
      builder.block(iron, half - 0.6, half - 0.2, y + 0.8, y + 0.92, v - 0.09, v + 0.09, false);
    }
    plant(builder, half - 0.5, SHELL_WALL + 0.6, y);
  }
  ceilingLights(builder, gym ? 0 : -LANE_HALF - 0.8, SHELL_WALL, floor.elevator.v0, ceiling);
}
