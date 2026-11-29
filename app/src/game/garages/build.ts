import * as THREE from 'three';
import { frameGroup } from '../buildings/frame.js';
import { Decor, type DecorLayer } from '../city/Decor.js';
import { CURB_HEIGHT } from '../layout.js';
import type { Garage } from './Garage.js';
import type { GaragePart } from './GaragePart.js';
import { AISLES, BAY_DEPTH, BAY_WIDTH, GARAGE_SIZE, HALF, ISLAND_BAY, KICKER, LEVEL, PARAPET, RAMP, RAMP_LANE, SLAB, WALL } from './layout.js';
import { signMaterial } from './sign.js';

type Point = [s: number, y: number, v: number];

const COLORS = {
  concrete: '#a8a59e',
  pillar: '#b4b1aa',
  core: '#9a968e',
  floor: '#7d7c78',
  ramp: '#86847f',
  line: '#ecebe4',
  yellow: '#e3b53a',
  post: '#2d3034',
  door: '#3a3f46',
  kicker: '#55565a',
};
/** One color per level, banded round the pillars so a level can be told at a glance. */
const LEVEL_COLORS = ['#c8453c', '#2f7fc1', '#3e9a5a', '#e0a32c', '#8a5bc8', '#d9762b'];
const LINE = 0.12;
const PAINT = 0.012;

/** A flat painted stripe from a to b on the floor at height y, in the garage's frame. */
function stripe(decor: Decor, hex: string, a: [number, number], b: [number, number], y: number, width: number) {
  const ds = b[0] - a[0];
  const dv = b[1] - a[1];
  const length = Math.hypot(ds, dv) || 1;
  const ns = (-dv / length) * (width / 2);
  const nv = (ds / length) * (width / 2);
  decor.quad('detail', hex, [a[0] + ns, y, a[1] + nv], [b[0] + ns, y, b[1] + nv], [b[0] - ns, y, b[1] - nv], [a[0] - ns, y, a[1] - nv], [0, 1, 0]);
}

function drawPart(decor: Decor, part: GaragePart, roof: number) {
  const { s0, s1, y0, y1, v0, v1 } = part;
  if (part.kind === 'slab') {
    decor.box('solid', COLORS.concrete, s0, s1, y0, y1, v0, v1, 't');
    decor.quad('detail', COLORS.floor, [s0, y1, v0], [s1, y1, v0], [s1, y1, v1], [s0, y1, v1], [0, 1, 0]);
  } else if (part.kind === 'pillar') decor.box('solid', COLORS.pillar, s0, s1, y0, y1, v0, v1, 'bt');
  else if (part.kind === 'core') {
    decor.box('solid', COLORS.core, s0, s1, y0, y1, v0, v1, 'bt');
    for (let y = CURB_HEIGHT; y < roof - 1; y += LEVEL) {
      const mid = (s0 + s1) / 2;
      decor.quad('detail', COLORS.door, [mid - 0.6, y, v0 - 0.01], [mid + 0.6, y, v0 - 0.01], [mid + 0.6, y + 2.1, v0 - 0.01], [mid - 0.6, y + 2.1, v0 - 0.01], [0, 0, -1]);
    }
  } else if (part.kind === 'post') {
    const s = (s0 + s1) / 2;
    const v = (v0 + v1) / 2;
    decor.box('solid', COLORS.post, s - 0.08, s + 0.08, y0, y1, v - 0.08, v + 0.08);
    decor.box('glow', '#ffffff', s - 0.3, s + 0.3, y1 - 0.25, y1 + 0.05, v - 0.3, v + 0.3, '');
  } else decor.box('solid', COLORS.concrete, s0, s1, y0, y1, v0, v1);
}

/** Bands of the level's color round every pillar, at eye height on each level. */
function bands(decor: Decor, garage: Garage) {
  for (let k = 0; k < garage.decks; k++) {
    const hex = LEVEL_COLORS[k % LEVEL_COLORS.length] ?? COLORS.yellow;
    const y = garage.level(k) + 1.1;
    for (const [s, v] of garage.pillars()) decor.box('detail', hex, s - 0.26, s + 0.26, y, y + 0.45, v - 0.26, v + 0.26, 'bt');
  }
}

function bayLines(decor: Decor, y: number) {
  const left = -HALF + WALL;
  for (let n = 0; n <= 6; n++) {
    const v = RAMP.v0 + BAY_WIDTH * n;
    stripe(decor, COLORS.line, [left, v], [left + BAY_DEPTH, v], y, LINE);
    stripe(decor, COLORS.line, [AISLES.left[1], v], [AISLES.left[1] + BAY_DEPTH, v], y, LINE);
  }
  for (let n = 0; n <= 3; n++) {
    const s = AISLES.left[1] + BAY_DEPTH + ISLAND_BAY * n;
    stripe(decor, COLORS.line, [s, RAMP.v0], [s, RAMP.v0 + BAY_DEPTH], y, LINE);
    stripe(decor, COLORS.line, [s, RAMP.v1 - BAY_DEPTH], [s, RAMP.v1], y, LINE);
  }
}

/** Lamps under each deck, over the aisles and halfway up each ramp, in the street lamps' material. */
function lights(decor: Decor, garage: Garage) {
  const front = (AISLES.front[0] + AISLES.front[1]) / 2;
  const back = (AISLES.back[0] + AISLES.back[1]) / 2;
  const left = (AISLES.left[0] + AISLES.left[1]) / 2;
  const spots: [number, number][] = [
    ...[-12, -2, 7, RAMP_LANE].flatMap((s): [number, number][] => [
      [s, front],
      [s, back],
    ]),
    [left, 12.3],
    [left, 21.7],
  ];
  for (let k = 1; k <= garage.decks; k++) {
    const y = garage.level(k) - SLAB;
    for (const [s, v] of spots) decor.box('glow', '#ffffff', s - 0.6, s + 0.6, y - 0.06, y, v - 0.15, v + 0.15, 't');
    if (k < garage.decks) decor.box('glow', '#ffffff', RAMP_LANE - 0.6, RAMP_LANE + 0.6, garage.level(k) + LEVEL / 2 - SLAB - 0.08, garage.level(k) + LEVEL / 2 - SLAB, 16.85, 17.15, 't');
  }
}

/** A ramp from level k to k + 1: a sloped slab, or on the ground floor a solid wedge. */
function ramp(decor: Decor, garage: Garage, k: number) {
  const { s0, s1, v0, v1 } = RAMP;
  const low = garage.level(k);
  const high = garage.level(k + 1);
  const layer: DecorLayer = 'solid';
  const top: Point[] = [
    [s0, low, v0],
    [s1, low, v0],
    [s1, high, v1],
    [s0, high, v1],
  ];
  decor.fan(layer, COLORS.ramp, top, [0, 1, 0]);
  if (k > 0) {
    decor.fan(layer, COLORS.concrete, top.map(([s, y, v]): Point => [s, y - SLAB, v]), [0, -1, 0]);
    for (const s of [s0, s1]) decor.quad(layer, COLORS.concrete, [s, low - SLAB, v0], [s, low, v0], [s, high, v1], [s, high - SLAB, v1], [s === s0 ? -1 : 1, 0, 0]);
    decor.quad(layer, COLORS.concrete, [s0, high - SLAB, v1], [s1, high - SLAB, v1], [s1, high, v1], [s0, high, v1], [0, 0, 1]);
  } else {
    for (const s of [s0, s1]) decor.fan(layer, COLORS.concrete, [[s, low, v0], [s, high, v1], [s, low, v1]], [s === s0 ? -1 : 1, 0, 0]);
    decor.quad(layer, COLORS.concrete, [s0, low, v1], [s1, low, v1], [s1, high, v1], [s0, high, v1], [0, 0, 1]);
  }
  const lift = PAINT;
  for (let n = 0; n < 6; n++) {
    const a = v0 + 1 + n * 3;
    const b = a + 1.6;
    const ya = low + ((high - low) * (a - v0)) / (v1 - v0) + lift;
    const yb = low + ((high - low) * (b - v0)) / (v1 - v0) + lift;
    decor.quad('detail', COLORS.yellow, [RAMP_LANE - 0.06, ya, a], [RAMP_LANE + 0.06, ya, a], [RAMP_LANE + 0.06, yb, b], [RAMP_LANE - 0.06, yb, b], [0, 1, 0]);
  }
}

/** The jump on the roof: a dark wedge with yellow sides, stripes across it and chevrons on the roof leading up to it. */
function kicker(decor: Decor, garage: Garage) {
  const { start, lip, across } = garage.kicker();
  const roof = garage.roof;
  const half = KICKER.width / 2;
  const side = (point: [number, number], sign: number): [number, number] => [point[0] + across[0] * half * sign, point[1] + across[1] * half * sign];
  const [a, b] = [side(start, 1), side(start, -1)];
  const [c, d] = [side(lip, -1), side(lip, 1)];
  const up = roof + KICKER.rise;
  const run: Point = [lip[0] - start[0], 0, lip[1] - start[1]];
  decor.fan('solid', COLORS.kicker, [[a[0], roof, a[1]], [b[0], roof, b[1]], [c[0], up, c[1]], [d[0], up, d[1]]], [0, 1, 0]);
  decor.fan('solid', COLORS.yellow, [[a[0], roof, a[1]], [d[0], up, d[1]], [d[0], roof, d[1]]], [across[0], 0, across[1]]);
  decor.fan('solid', COLORS.yellow, [[b[0], roof, b[1]], [c[0], up, c[1]], [c[0], roof, c[1]]], [-across[0], 0, -across[1]]);
  decor.quad('solid', COLORS.yellow, [c[0], roof, c[1]], [d[0], roof, d[1]], [d[0], up, d[1]], [c[0], up, c[1]], run);
  for (const t of [0.25, 0.55, 0.85]) {
    const at: [number, number] = [start[0] + (lip[0] - start[0]) * t, start[1] + (lip[1] - start[1]) * t];
    stripe(decor, COLORS.yellow, side(at, 0.9), side(at, -0.9), roof + KICKER.rise * t + 0.05, 0.35);
  }
  const back: [number, number] = [-Math.SQRT1_2, -Math.SQRT1_2];
  for (const distance of [3, 6.5, 10]) {
    const tip: [number, number] = [start[0] + back[0] * (distance - 0.6), start[1] + back[1] * (distance - 0.6)];
    const center: [number, number] = [start[0] + back[0] * distance, start[1] + back[1] * distance];
    for (const sign of [1, -1]) {
      const arm: [number, number] = [center[0] + across[0] * 1.3 * sign, center[1] + across[1] * 1.3 * sign];
      stripe(decor, COLORS.yellow, arm, tip, roof + PAINT, 0.3);
    }
  }
}

/** Everything drawn of a garage, in one Decor written in world space, and its two parking signs. */
export function dressGarage(garage: Garage): { decor: Decor; signs: THREE.Group } {
  const decor = new Decor().face(garage.frame);
  for (const part of garage.parts) drawPart(decor, part, garage.roof);
  decor.quad('detail', COLORS.floor, [-HALF, CURB_HEIGHT + 0.006, 0], [HALF, CURB_HEIGHT + 0.006, 0], [HALF, CURB_HEIGHT + 0.006, GARAGE_SIZE], [-HALF, CURB_HEIGHT + 0.006, GARAGE_SIZE], [0, 1, 0]);
  for (let k = 0; k < garage.decks; k++) ramp(decor, garage, k);
  for (let k = 0; k <= garage.decks; k++) bayLines(decor, garage.level(k) + PAINT);
  bands(decor, garage);
  lights(decor, garage);
  kicker(decor, garage);
  stripe(decor, COLORS.yellow, [RAMP.s0, -2.9], [RAMP.s1, -2.9], CURB_HEIGHT + PAINT, 0.3);

  const signs = frameGroup(garage.frame);
  const material = signMaterial();
  const place = (s: number, y: number, size: number) => {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
    sign.position.set(s, y, -0.02);
    sign.rotation.y = Math.PI;
    signs.add(sign);
  };
  place(RAMP_LANE, garage.level(1) + PARAPET / 2, 0.85);
  place(0, garage.roof + PARAPET / 2, 0.85);
  return { decor, signs };
}
