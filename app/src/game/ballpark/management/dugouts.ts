import type { StadiumTier } from '@owbs/shared';
import * as THREE from 'three';
import { modelLayer } from '../../models/modelLayer.js';
import type { BatRack } from '../BatRack.js';
import { INFIELD_SCALE } from '../field.js';
import { chainLinkTexture, signTexture } from './canvases.js';
import type { DugoutStyle } from './DugoutStyle.js';
import type { ParkBuilder } from './ParkBuilder.js';
import { TIER_LOOKS } from './tiers.js';

const HEIGHT = 2.6;
const FLOOR = 0.15;
const WALL = 0.25;
const SEAT = FLOOR + 0.42;
const STEP = 0.4;
const LINK_TILE = 0.16;
/** The lean `Ballpark` stands a racked bat at, as a tilt of its length off the vertical toward the back. */
const BAT_TILT = -0.219;
const BAT_LENGTH = 0.86;
const CANOPY_SLOPE = 0.12;
const CANOPY_BASE = 0.05;
const SPARE_SLOTS = [-0.4, 0.4, -0.27, 0.27, -0.14, 0.14];
/** The first base dugout, which carries the HOME sign. */
const HOME_SIDE = -1;
/** The front of the bench's collider and the back of the front rail's, in a dugout's own depth from its center. */
const BENCH_FRONT = 0.8;
const RAIL_BACK = 0.15;
const UP = new THREE.Vector3(0, 1, 0);

/** Everything one dugout is built from, shared by both sides. */
class DugoutKit {
  readonly wall: THREE.Material;
  readonly roof: THREE.Material;
  readonly trim: THREE.Material;
  readonly frame: THREE.Material;
  readonly floor: THREE.Material;
  readonly wood: THREE.Material;
  readonly pad: THREE.Material;
  /** Draws Sculta models in their own vertex colors. */
  readonly colored = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  readonly glow: THREE.Material | null;
  readonly edge: THREE.Material;
  private linkMaterial: THREE.Material | null = null;
  private glassMaterial: THREE.Material | null = null;

  constructor(
    readonly b: ParkBuilder,
    readonly tier: StadiumTier,
  ) {
    const { facilities: style, palette, dugoutStyle } = TIER_LOOKS[tier];
    this.wall = b.paint(style.wall);
    this.roof = b.paint(style.roof, 0.6);
    this.trim = b.paint(style.trim, 0.6);
    this.frame = b.paint(style.frame, 0.5, 0.4);
    this.floor = b.paint(palette.concrete);
    this.wood = b.paint('#8a5a35', 0.8);
    this.pad = b.paint(dugoutStyle.pad, 0.55);
    this.glow = style.glow ? b.glow(style.glow) : null;
    this.edge = this.glow ?? b.paint('#f2c14e', 0.6);
  }

  get link(): THREE.Material {
    this.linkMaterial ??= new THREE.MeshStandardMaterial({
      map: chainLinkTexture(),
      color: '#c4c9cd',
      roughness: 0.5,
      metalness: 0.6,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    return this.linkMaterial;
  }

  get glass(): THREE.Material {
    const glow = TIER_LOOKS[this.tier].facilities.glow;
    this.glassMaterial ??= new THREE.MeshStandardMaterial({
      color: '#bfefff',
      emissive: glow ?? '#000000',
      emissiveIntensity: 0.15,
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    return this.glassMaterial;
  }

  /** A chain-link panel standing in the frame, facing local +Z when not turned, wire diamonds kept the same size whatever its size. */
  chainLink(parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, turn = 0) {
    const geometry = new THREE.PlaneGeometry(w, h);
    const uv = geometry.getAttribute('uv');
    for (let n = 0; n < uv.count; n++) uv.setXY(n, (uv.getX(n) * w) / LINK_TILE, (uv.getY(n) * h) / LINK_TILE);
    const mesh = new THREE.Mesh(geometry, this.link);
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    this.b.add(mesh, parent, false);
  }
}

/** Posts with chain-link between them along the back, across both ends, a wooden kickboard and a top rail. */
function chainLinkWalls(kit: DugoutKit, frame: THREE.Group, half: number, depth: number) {
  const { b } = kit;
  const back = -depth / 2;
  const posts: [number, number][] = [
    [-half, back],
    [-half / 2, back],
    [0, back],
    [half / 2, back],
    [half, back],
    [-half, -back],
    [half, -back],
  ];
  for (const [x, z] of posts) b.box(kit.frame, x - Math.sign(x) * 0.05, HEIGHT / 2, z - Math.sign(z) * 0.05, 0.1, HEIGHT, 0.1, 0, frame);
  kit.chainLink(frame, 0, FLOOR + 0.3 + (HEIGHT - FLOOR - 0.3) / 2, back + 0.06, half * 2, HEIGHT - FLOOR - 0.3);
  b.box(kit.wood, 0, FLOOR + 0.15, back + 0.06, half * 2, 0.3, 0.06, 0, frame);
  b.box(kit.frame, 0, HEIGHT - 0.05, back + 0.05, half * 2, 0.06, 0.06, 0, frame);
  for (const end of [-1, 1]) {
    const x = end * (half - 0.06);
    kit.chainLink(frame, x, FLOOR + 0.3 + (HEIGHT - FLOOR - 0.3) / 2, 0, depth, HEIGHT - FLOOR - 0.3, Math.PI / 2);
    b.box(kit.wood, x, FLOOR + 0.15, 0, 0.06, 0.3, depth, 0, frame);
  }
}

function blockWalls(kit: DugoutKit, frame: THREE.Group, half: number, depth: number, style: DugoutStyle) {
  const { b } = kit;
  const back = -depth / 2;
  b.box(kit.wall, 0, HEIGHT / 2, back + WALL / 2, half * 2, HEIGHT, WALL, 0, frame);
  for (const end of [-1, 1]) b.box(kit.wall, end * (half - WALL / 2), HEIGHT / 2, 0, WALL, HEIGHT, depth, 0, frame);
  if (style.bench === 'padded' || style.bench === 'pods') {
    b.box(kit.trim, 0, FLOOR + 0.06, back + WALL + 0.01, half * 2 - WALL * 2, 0.12, 0.02, 0, frame, false);
  }
  if (kit.glow) {
    for (const end of [-1, 1]) b.box(kit.glow, end * (half - WALL - 0.01), HEIGHT - 0.2, 0, 0.02, 0.06, depth - 0.4, 0, frame, false);
  }
}

function sheetRoof(kit: DugoutKit, frame: THREE.Group, half: number, depth: number) {
  kit.b.box(kit.roof, 0, HEIGHT + 0.03, 0.1, half * 2 + 0.3, 0.06, depth + 0.4, 0, frame);
}

function flatRoof(kit: DugoutKit, frame: THREE.Group, half: number, depth: number, style: DugoutStyle) {
  const { b } = kit;
  const front = depth / 2;
  b.box(kit.roof, 0, HEIGHT + 0.12, 0.15, half * 2 + 0.4, 0.25, depth + 0.6, 0, frame);
  if (style.sign === 'none') {
    b.box(kit.glow ?? kit.trim, 0, HEIGHT + 0.04, front + 0.46, half * 2 + 0.4, 0.14, 0.06, 0, frame, false);
    return;
  }
  b.box(kit.trim, 0, HEIGHT + 0.1, front + 0.49, half * 2 + 0.4, 0.62, 0.08, 0, frame);
  if (style.sign === 'lit') {
    b.box(b.glow('#fff1cf'), 0, HEIGHT - 0.01, front + 0.2, half * 2 - 0.6, 0.04, 0.12, 0, frame, false);
    b.box(b.glow('#fff1cf'), 0, HEIGHT + 0.43, front + 0.52, half * 2 + 0.4, 0.04, 0.04, 0, frame, false);
  }
}

/** A canopy that rises toward the field from the back wall, running out past the front with a glowing lip. */
function canopyRoof(kit: DugoutKit, frame: THREE.Group, half: number, depth: number) {
  const { b } = kit;
  const reach = depth + 1.4;
  const center = 0.4;
  const rise = Math.tan(CANOPY_SLOPE);
  const middle = HEIGHT + CANOPY_BASE + (reach / 2) * rise;
  const at = (z: number) => middle + (z - center) * rise;
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 0.6, 0.18, reach / Math.cos(CANOPY_SLOPE)), kit.roof);
  canopy.position.set(0, middle, center);
  canopy.rotation.x = -CANOPY_SLOPE;
  b.add(canopy, frame);
  const lip = center + reach / 2;
  b.box(kit.glow ?? kit.trim, 0, at(lip), lip, half * 2 + 0.6, 0.08, 0.08, 0, frame, false);
  b.box(kit.frame, 0, HEIGHT - 0.1, depth / 2 - 0.1, half * 2 - WALL * 2, 0.2, 0.2, 0, frame);
  b.box(kit.glow ?? kit.trim, 0, HEIGHT - 0.21, depth / 2 - 0.1, half * 2 - WALL * 2 - 0.2, 0.03, 0.08, 0, frame, false);
  const postZ = depth / 2 + 0.25;
  const top = at(postZ) - 0.09;
  for (const end of [-1, 1]) {
    b.box(kit.frame, end * (half + 0.15), top / 2, postZ, 0.14, top, 0.14, 0, frame);
    b.solidIn(frame, end * (half + 0.15) - 0.1, end * (half + 0.15) + 0.1, 0, top, postZ - 0.1, postZ + 0.1);
  }
}

/** Where the hologram sign floats, over the canopy's front. */
function canopyTop(depth: number): number {
  const reach = depth + 1.4;
  return HEIGHT + CANOPY_BASE + (reach / 2 + depth / 2 + 0.6 - 0.4) * Math.tan(CANOPY_SLOPE) + 0.1;
}

function frontRail(kit: DugoutKit, frame: THREE.Group, railHalf: number, depth: number, style: DugoutStyle) {
  const { b } = kit;
  const z = depth / 2 - 0.1;
  const posts = [-railHalf, 0, railHalf];
  if (style.rail === 'chainLink') {
    for (const x of posts) b.box(kit.frame, x, FLOOR + 0.6, z, 0.07, 1.2, 0.07, 0, frame);
    b.box(kit.frame, 0, FLOOR + 1.2, z, railHalf * 2, 0.06, 0.06, 0, frame);
    kit.chainLink(frame, 0, FLOOR + 0.6, z, railHalf * 2, 1.15);
    return;
  }
  if (style.rail === 'glass') {
    b.box(kit.glass, 0, FLOOR + 0.62, z, railHalf * 2, 1.04, 0.04, 0, frame, false);
    b.box(kit.glow ?? kit.trim, 0, FLOOR + 1.16, z, railHalf * 2 + 0.06, 0.05, 0.08, 0, frame, false);
    b.box(kit.frame, 0, FLOOR + 0.06, z, railHalf * 2 + 0.06, 0.12, 0.1, 0, frame);
    for (const x of posts) b.box(kit.frame, x, FLOOR + 0.6, z, 0.06, 1.1, 0.1, 0, frame);
    return;
  }
  for (const x of posts) b.box(kit.trim, x, FLOOR + 0.48, z, 0.08, 0.95, 0.08, 0, frame);
  if (style.rail === 'pipe') {
    b.box(kit.trim, 0, FLOOR + 0.95, z, railHalf * 2, 0.08, 0.08, 0, frame);
    return;
  }
  b.box(kit.wall, 0, FLOOR + 0.3, z, railHalf * 2, 0.6, 0.1, 0, frame);
  b.box(kit.pad, 0, FLOOR + 0.98, z, railHalf * 2 + 0.2, 0.16, 0.24, 0, frame);
}

function bench(kit: DugoutKit, frame: THREE.Group, half: number, depth: number, style: DugoutStyle) {
  const { b } = kit;
  const back = -depth / 2;
  const x0 = -half + 2.9;
  const x1 = half - 0.7;
  const length = x1 - x0;
  const mid = (x0 + x1) / 2;
  const z = back + 0.55;
  if (style.bench === 'pods') {
    const count = Math.floor(length / 0.62);
    for (let n = 0; n < count; n++) {
      const x = x0 + (length * (n + 0.5)) / count;
      b.box(kit.wall, x, SEAT - 0.08, z, 0.52, 0.16, 0.48, 0, frame);
      b.box(kit.pad, x, SEAT + 0.32, back + WALL + 0.06, 0.48, 0.6, 0.1, 0, frame);
      b.box(kit.frame, x, (FLOOR + SEAT - 0.16) / 2, z, 0.12, SEAT - 0.16 - FLOOR, 0.12, 0, frame);
      if (kit.glow) b.box(kit.glow, x, SEAT - 0.17, z + 0.2, 0.4, 0.03, 0.04, 0, frame, false);
    }
    return;
  }
  const top = style.bench === 'plank' ? kit.wood : style.bench === 'metal' ? kit.frame : kit.pad;
  b.box(top, mid, SEAT - 0.05, z, length, 0.1, 0.5, 0, frame);
  const legs = style.bench === 'plank' ? kit.wood : kit.frame;
  for (const x of [x0 + 0.3, mid, x1 - 0.3]) b.box(legs, x, (FLOOR + SEAT - 0.1) / 2, z, 0.08, SEAT - 0.1 - FLOOR, 0.4, 0, frame);
  if (style.bench === 'padded') b.box(kit.pad, mid, SEAT + 0.42, back + WALL + 0.05, length, 0.46, 0.1, 0, frame);
}

/** A shelf of cubbies on the back wall over the bench, each with a batting helmet in it. */
function cubbies(kit: DugoutKit, frame: THREE.Group, half: number, depth: number) {
  const { b } = kit;
  const back = -depth / 2 + WALL;
  const x0 = -half + 2.9;
  const x1 = half - 0.7;
  const y0 = 1.55;
  const y1 = 2.2;
  const deep = 0.34;
  const count = Math.floor((x1 - x0) / 0.5);
  const cell = (x1 - x0) / count;
  for (const y of [y0, y1]) b.box(kit.frame, (x0 + x1) / 2, y, back + deep / 2, x1 - x0, 0.04, deep, 0, frame);
  const helmet = modelLayer('props/battingHelmet', 'solid', { colors: { pad: TIER_LOOKS[kit.tier].dugoutStyle.pad } });
  for (let n = 0; n <= count; n++) b.box(kit.frame, x0 + n * cell, (y0 + y1) / 2, back + deep / 2, 0.03, y1 - y0, deep, 0, frame);
  for (let n = 0; n < count; n++) {
    const x = x0 + (n + 0.5) * cell;
    const shell = new THREE.Mesh(helmet, kit.colored);
    shell.position.set(x, y0 + 0.02, back + 0.17);
    b.add(shell, frame);
  }
}

function cooler(kit: DugoutKit, frame: THREE.Group, half: number, depth: number) {
  const { b } = kit;
  const x = half - 0.75;
  const z = -depth / 2 + 1.25;
  b.box(kit.frame, x, FLOOR + 0.3, z, 0.5, 0.6, 0.5, 0, frame);
  const jug = new THREE.Mesh(modelLayer('props/waterJug', 'solid'), kit.colored);
  jug.position.set(x, FLOOR + 0.6, z);
  b.add(jug, frame);
  b.solidIn(frame, x - 0.3, x + 0.3, FLOOR, FLOOR + 1.1, z - 0.3, z + 0.3);
}

/** A half-height step in front of each opening, the spans of the front outside the rail where the dugout is walked into. */
function steps(kit: DugoutKit, frame: THREE.Group, openings: [number, number][], depth: number) {
  const { b } = kit;
  const front = depth / 2;
  for (const [from, to] of openings) {
    const mid = (from + to) / 2;
    const width = to - from;
    b.box(kit.floor, mid, FLOOR / 4, front + STEP / 2, width, FLOOR / 2, STEP, 0, frame);
    b.box(kit.edge, mid, FLOOR / 2 + 0.003, front + STEP - 0.04, width, 0.006, 0.06, 0, frame, false);
    b.box(kit.edge, mid, FLOOR + 0.003, front - 0.04, width, 0.006, 0.06, 0, frame, false);
    b.solidIn(frame, from, to, 0, FLOOR / 2, front, front + STEP);
  }
}

/** The bat rack: one bat in it can be picked up, and spares stand either side of it. */
function rack(kit: DugoutKit, frame: THREE.Group, x: number, z: number, style: DugoutStyle) {
  const { b } = kit;
  const wood = style.walls === 'chainLink' ? kit.wood : kit.frame;
  b.box(wood, x, FLOOR + 0.04, z, 1, 0.08, 0.35, 0, frame);
  b.box(style.spareBats > 3 ? kit.trim : wood, x, FLOOR + 0.95, z - 0.12, 1, 0.1, 0.12, 0, frame);
  for (const leg of [-0.45, 0.45]) b.box(wood, x + leg, FLOOR + 0.5, z - 0.12, 0.08, 1, 0.08, 0, frame);
  const lean = new THREE.Vector3(0, Math.cos(BAT_TILT), Math.sin(BAT_TILT));
  const bat = new THREE.CylinderGeometry(0.033, 0.015, BAT_LENGTH, 10);
  const finish = b.paint('#c99a5b', 0.55);
  for (const slot of SPARE_SLOTS.slice(0, style.spareBats)) {
    const spare = new THREE.Mesh(bat, finish);
    spare.position.set(x + slot, FLOOR + 0.08, z + 0.05).addScaledVector(lean, BAT_LENGTH / 2);
    spare.rotation.x = BAT_TILT;
    b.add(spare, frame);
  }
  b.solidIn(frame, x - 0.5, x + 0.5, 0, FLOOR + 1, z - 0.2, z + 0.18);
}

function sign(kit: DugoutKit, frame: THREE.Group, text: string, depth: number, style: DugoutStyle) {
  if (style.sign === 'none') return;
  const look = TIER_LOOKS[kit.tier];
  const font = look.facilities.font;
  const width = 2.4;
  const y = HEIGHT + 0.1;
  const z = depth / 2 + 0.54;
  if (style.sign === 'hologram') {
    const glow = look.facilities.glow ?? '#7ff6ff';
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 1.2, width * 0.3),
      new THREE.MeshBasicMaterial({ map: signTexture(text, '#0b1530', glow, font), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    panel.position.set(0, canopyTop(depth) + width * 0.15 + 0.1, depth / 2 + 0.6);
    kit.b.add(panel, frame, false);
    return;
  }
  const ink = style.sign === 'lit' ? '#fff6d8' : '#f4f1e8';
  kit.b.face(signTexture(text, look.facilities.trim, ink, font), 0, y, z, width, width / 4, frame, style.sign === 'painted');
}

/** Where one side's dugout stands in field space, read from the infield in use: its center, the turn that faces it onto the field, its half length and depth. */
function dugoutPlace(tier: StadiumTier, side: number): { x: number; z: number; turn: number; half: number; depth: number } {
  const { dugout } = TIER_LOOKS[tier];
  const along = ((dugout.from + dugout.to) / 2) * INFIELD_SCALE;
  const out = dugout.out * INFIELD_SCALE + dugout.depth / 2;
  return {
    x: side * Math.SQRT1_2 * (along + out),
    z: Math.SQRT1_2 * (along - out),
    turn: -side * (Math.PI / 4),
    half: (dugout.to - dugout.from) / 2,
    depth: dugout.depth,
  };
}

/**
 * Where the home side waits to bat, in field space: on the first base dugout's floor once built, facing the field,
 * halfway between the bench and the front rail, where the turned dugout's boxy colliders leave room to stand.
 */
export function homeBench(tier: StadiumTier, built: boolean): { at: THREE.Vector3; heading: number } {
  const { x, z, turn, depth } = dugoutPlace(tier, HOME_SIDE);
  const between = (-depth / 2 + BENCH_FRONT + depth / 2 - RAIL_BACK) / 2;
  const at = new THREE.Vector3(0, built ? FLOOR : 0, between).applyAxisAngle(UP, turn);
  return { at: at.add(new THREE.Vector3(x, 0, z)), heading: turn };
}

/** Walk-in dugouts with an open front onto the field, a raised floor, a bench, a roof and a bat rack, dressed for the tier; returns the racks. */
export function buildDugouts(b: ParkBuilder, tier: StadiumTier): BatRack[] {
  const { dugoutStyle: style } = TIER_LOOKS[tier];
  const kit = new DugoutKit(b, tier);
  const racks: BatRack[] = [];
  for (const side of [HOME_SIDE, -HOME_SIDE]) {
    const { x, z, turn, half, depth } = dugoutPlace(tier, side);
    const length = half * 2;
    const back = -depth / 2;
    const railHalf = length / 4;
    const openings: [number, number][] = [
      [-half + WALL, -railHalf],
      [railHalf, half - WALL],
    ];
    const frame = b.frame(x, z, turn);
    b.box(kit.floor, 0, FLOOR / 2, 0, length, FLOOR, depth, 0, frame);
    b.solidIn(frame, -half + WALL, half - WALL, 0, FLOOR, back + WALL, -back);
    b.solidIn(frame, -half, half, 0, HEIGHT, back, back + WALL);
    for (const end of [-1, 1]) b.solidIn(frame, end * half - WALL, end * half, 0, HEIGHT, back, -back);
    b.solidIn(frame, -half, half, HEIGHT, HEIGHT + 0.25, back, -back + 0.3);
    b.solidIn(frame, -half + 2.9, half - 0.5, 0, SEAT, back + 0.3, back + BENCH_FRONT);
    b.solidIn(frame, -railHalf, railHalf, 0, FLOOR + 1, -back - RAIL_BACK, -back - 0.05);

    if (style.walls === 'chainLink') chainLinkWalls(kit, frame, half, depth);
    else blockWalls(kit, frame, half, depth, style);
    if (style.roof === 'sheet') sheetRoof(kit, frame, half, depth);
    else if (style.roof === 'canopy') canopyRoof(kit, frame, half, depth);
    else flatRoof(kit, frame, half, depth, style);
    frontRail(kit, frame, railHalf, depth, style);
    bench(kit, frame, half, depth, style);
    if (style.cubbies) cubbies(kit, frame, half, depth);
    if (style.cooler) cooler(kit, frame, half, depth);
    if (style.steps) steps(kit, frame, openings, depth);
    sign(kit, frame, side === HOME_SIDE ? 'HOME' : 'VISITORS', depth, style);

    const rackX = -half + 1.2;
    const rackZ = back + 0.55;
    rack(kit, frame, rackX, rackZ, style);
    frame.updateMatrix();
    racks.push({ at: new THREE.Vector3(rackX, FLOOR + 0.08, rackZ + 0.05).applyMatrix4(frame.matrix), heading: frame.rotation.y });
  }
  return racks;
}
