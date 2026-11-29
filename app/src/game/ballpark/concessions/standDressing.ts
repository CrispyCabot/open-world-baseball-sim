import type * as THREE from 'three';
import type { ParkBuilder } from '../management/ParkBuilder.js';
import type { StadiumPalette } from '../management/StadiumPalette.js';
import type { StandSpot } from './StandSpot.js';

const CREAM = '#fff4dc';
const ICE = '#bfe9ff';

/** A stand's upgrades over the base stall, in its frame (counter toward +Z): no colliders, no shadows. */
export function dressStand(b: ParkBuilder, spot: StandSpot, level: number, palette: StadiumPalette) {
  if (level < 1) return;
  const frame = b.frame(spot.x, spot.z, spot.turn, spot.y);
  const piece = (material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) => b.box(material, x, y, z, w, h, d, 0, frame, false);
  const cream = b.glow(CREAM);
  const dark = b.paint('#2a2d31', 0.6, 0.3);
  piece(b.paint(palette.board, 0.7), 0, 1.85, -0.77, 2.6, 0.78, 0.04);
  for (const [y, w] of [
    [2.08, 1.6],
    [1.9, 2.1],
    [1.74, 2.1],
    [1.58, 1.8],
  ] as const)
    piece(cream, 0, y, -0.745, w, 0.05, 0.01);
  piece(dark, 1.25, 1.19, 0.72, 0.36, 0.2, 0.3);
  piece(b.glow(ICE), 1.25, 1.31, 0.62, 0.22, 0.1, 0.02);
  if (level < 2) return;
  const trim = b.glow(palette.glow ?? palette.trim);
  piece(trim, 0, 2.43, 1.49, 4.2, 0.05, 0.03);
  for (const side of [-1, 1]) {
    piece(dark, side, 2.47, 0.75, 0.02, 0.26, 0.02);
    piece(cream, side, 2.29, 0.75, 0.2, 0.12, 0.2);
  }
  piece(b.paint(palette.steel, 0.4, 0.5), -1.35, 0.85, -0.45, 0.6, 1.7, 0.6);
  piece(b.glow(ICE), -1.35, 0.95, -0.14, 0.5, 1.3, 0.02);
  if (level < 3) return;
  piece(trim, 0, 3.64, 1.24, 3.8, 0.06, 0.04);
  piece(trim, 0, 2.75, 1.24, 3.8, 0.06, 0.04);
  for (const side of [-1, 1]) piece(trim, side * 1.88, 3.19, 1.24, 0.06, 0.95, 0.04);
  piece(b.paint(palette.glass, 0.15, 0.2), -0.6, 1.27, 0.75, 1.1, 0.36, 0.42);
  piece(cream, -0.6, 1.43, 0.75, 1.0, 0.03, 0.36);
}

/** Where a stand's vendors stand behind its counter, in field space, more of them as it levels up. */
export function standVendors(spot: StandSpot, level: number): { x: number; y: number; z: number; heading: number }[] {
  const lanes = level >= 3 ? [-1.1, 0, 1.1] : level >= 1 ? [-0.8, 0.8] : [0];
  const cos = Math.cos(spot.turn);
  const sin = Math.sin(spot.turn);
  const back = 0.15;
  return lanes.map((lx) => ({ x: spot.x + lx * cos + back * sin, y: spot.y, z: spot.z - lx * sin + back * cos, heading: spot.turn }));
}
