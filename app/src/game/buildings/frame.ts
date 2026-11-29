import * as THREE from 'three';
import type { CityBuilding } from '../CityBuilding.js';
import { CURB_HEIGHT } from '../layout.js';
import type { BuildingFrame } from './BuildingFrame.js';

const HEADINGS = { north: 0, south: Math.PI, west: Math.PI / 2, east: -Math.PI / 2 } as const;

export function frameOf(building: CityBuilding): BuildingFrame {
  const across = building.door.side === 'north' || building.door.side === 'south';
  return {
    x: building.door.x,
    z: building.door.z,
    heading: HEADINGS[building.door.side],
    width: across ? building.w : building.d,
    depth: across ? building.d : building.w,
    base: CURB_HEIGHT,
    height: building.height,
  };
}

export function toWorld(frame: BuildingFrame, s: number, v: number, y = 0, out = new THREE.Vector3()): THREE.Vector3 {
  const cos = Math.cos(frame.heading);
  const sin = Math.sin(frame.heading);
  return out.set(frame.x + cos * s + sin * v, y, frame.z - sin * s + cos * v);
}

export function toLocal(frame: BuildingFrame, x: number, z: number): { s: number; v: number } {
  const cos = Math.cos(frame.heading);
  const sin = Math.sin(frame.heading);
  const dx = x - frame.x;
  const dz = z - frame.z;
  return { s: cos * dx - sin * dz, v: sin * dx + cos * dz };
}

/** The world box of a local box; exact because a frame only ever turns by right angles. */
export function localBox(frame: BuildingFrame, s0: number, s1: number, y0: number, y1: number, v0: number, v1: number): THREE.Box3 {
  const a = toWorld(frame, s0, v0);
  const b = toWorld(frame, s1, v1);
  return new THREE.Box3(
    new THREE.Vector3(Math.min(a.x, b.x), y0, Math.min(a.z, b.z)),
    new THREE.Vector3(Math.max(a.x, b.x), y1, Math.max(a.z, b.z)),
  );
}

/** A group placed in the frame, so meshes built in local coordinates land in the world. */
export function frameGroup(frame: BuildingFrame): THREE.Group {
  const group = new THREE.Group();
  group.position.set(frame.x, 0, frame.z);
  group.rotation.y = frame.heading;
  return group;
}

export function inside(frame: BuildingFrame, x: number, z: number, margin = 0): boolean {
  const { s, v } = toLocal(frame, x, z);
  return Math.abs(s) < frame.width / 2 - margin && v > margin && v < frame.depth - margin;
}
