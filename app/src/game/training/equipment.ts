import * as THREE from 'three';
import type { Area } from '../Area.js';
import type { ParkBuilder } from '../ballpark/management/ParkBuilder.js';
import type { TrainingSpot } from './TrainingSpot.js';

/** Height of the treadmill's belt, where the runner's feet go. */
export const BELT_HEIGHT = 0.22;
/** How far up from the hips' end of the bench the bar rests on its uprights, and how far toward the head. */
export const BAR_REST = new THREE.Vector3(0, 1.05, -0.56);
/** The cage doors: a gap in each lane's end net on the batter's side, from this far past the lane's center to the next. */
export const CAGE_DOOR: [number, number] = [0.4, 1.6];
/** The runner stands this far behind the belt's middle. */
const RUNNER_BACK = 0.1;
const STANCE_SIDE = 0.98;
const PLATE_IN = 1.415;

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The bench press and the treadmill, placed from the weight room's floor with its door on the west (x0) side. */
export function weightRoomSpots({ x0, z0, z1 }: Area): TrainingSpot[] {
  const x = x0 + 4.6;
  const bench = v(x, 0, z0 + 2.7);
  const belt = v(x, BELT_HEIGHT, z1 - 3);
  return [
    {
      station: 'bench',
      position: bench,
      heading: 0,
      exit: v(x + 0.85, 0, bench.z),
      view: { from: v(x + 2.3, 1.75, bench.z + 0.8), at: v(x, 0.75, bench.z - 0.5) },
      prop: bench.clone().add(BAR_REST),
      target: bench,
    },
    {
      station: 'treadmill',
      position: belt,
      heading: 0,
      exit: v(x + 0.9, 0, belt.z),
      view: { from: v(x + 2.6, 1.8, belt.z - 2), at: v(x, 1, belt.z + 0.1) },
      prop: belt,
      target: belt,
    },
  ];
}

/** One batting station per cage lane: the batter's spot beside the plate, facing it like the stance at home. */
export function cageSpots({ x0, x1, z0, z1 }: Area): TrainingSpot[] {
  const mid = (x0 + x1) / 2;
  return [(x0 + mid) / 2, (mid + x1) / 2].map((cx): TrainingSpot => {
    const position = v(cx + STANCE_SIDE, 0, z0 + PLATE_IN + 0.05);
    return {
      station: 'cage',
      position,
      heading: -Math.PI / 2,
      exit: v(cx + STANCE_SIDE, 0, z0 + 0.9),
      view: { from: v(cx - 0.9, 1.8, z0 + 0.35), at: v(cx + 0.3, 0.9, z0 + 6) },
      prop: v(cx, 1, z1 - 1.7),
      target: v(cx, 0.85, z0 + PLATE_IN + 0.2),
    };
  });
}

/** A flat bench with the bar's uprights at the head end; the bar itself moves, so training owns it. */
export function buildBench(b: ParkBuilder, spot: TrainingSpot, steel: string, pad: string) {
  const frame = b.frame(spot.position.x, spot.position.z, spot.heading);
  const metal = b.paint(steel, 0.4, 0.6);
  b.box(b.paint(pad, 0.7), 0, 0.45, -0.45, 0.32, 0.1, 1.25, 0, frame);
  b.box(metal, 0, 0.2, -0.45, 0.12, 0.4, 1, 0, frame);
  b.box(metal, 0, 0.03, -0.45, 0.5, 0.06, 1.15, 0, frame);
  for (const side of [-1, 1]) {
    b.box(metal, side * 0.55, 0.56, BAR_REST.z, 0.06, 1.12, 0.06, 0, frame);
    b.box(metal, side * 0.55, 0.02, BAR_REST.z, 0.3, 0.04, 0.3, 0, frame);
    b.box(metal, side * 0.55, BAR_REST.y - 0.06, BAR_REST.z + 0.05, 0.07, 0.04, 0.12, 0, frame);
    b.solidIn(frame, side * 0.55 - 0.06, side * 0.55 + 0.06, 0, 1.12, BAR_REST.z - 0.06, BAR_REST.z + 0.06);
  }
  b.solidIn(frame, -0.18, 0.18, 0, 0.5, -1.08, 0.18);
}

/** A treadmill facing +Z in its own frame: deck and belt, the console on two posts and the hand rails. */
export function buildTreadmill(b: ParkBuilder, spot: TrainingSpot, steel: string, screen: string) {
  const { position, heading } = spot;
  const frame = b.frame(position.x + Math.sin(heading) * RUNNER_BACK, position.z + Math.cos(heading) * RUNNER_BACK, heading);
  const metal = b.paint(steel, 0.4, 0.6);
  b.box(b.paint('#2a2d31', 0.6), 0, BELT_HEIGHT / 2, 0, 0.8, BELT_HEIGHT, 1.9, 0, frame);
  b.box(b.paint('#141517', 0.9), 0, BELT_HEIGHT + 0.004, 0, 0.62, 0.01, 1.7, 0, frame, false);
  b.solidIn(frame, -0.4, 0.4, 0, BELT_HEIGHT, -0.95, 0.95);
  for (const side of [-1, 1]) {
    b.box(metal, side * 0.38, 0.7, 0.92, 0.06, 1.1, 0.06, 0, frame);
    b.box(metal, side * 0.4, 1.02, 0.6, 0.05, 0.05, 0.65, 0, frame);
  }
  b.box(b.paint('#2a2d31', 0.5), 0, 1.3, 0.95, 0.85, 0.32, 0.16, 0, frame);
  b.box(b.glow(screen), 0, 1.32, 0.86, 0.5, 0.18, 0.02, 0, frame, false);
  b.solidIn(frame, -0.45, 0.45, 0, 1.45, 0.86, 1.04);
}
