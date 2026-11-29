import * as THREE from 'three';
import { CURB_HEIGHT } from '../../layout.js';
import { parkingTexture, signAtlas, signTexture } from './canvases.js';
import { buildHallShell } from './hallBuilder.js';
import type { ParkBuilder } from './ParkBuilder.js';
import { ScoreboardFace } from './ScoreboardFace.js';
import type { StadiumPalette } from './StadiumPalette.js';
import type { Facing, StadiumPiece } from './StadiumPiece.js';
import type { TierLook } from './TierLook.js';

type Piece<K extends StadiumPiece['kind']> = Extract<StadiumPiece, { kind: K }>;

/** Roof posts stand on the top row, inset from its back edge, so none passes through the seats or shares a face with them. */
const POST = 0.28;
const POST_INSET = 0.07;

const FACING_TURN: Record<Facing, number> = { 'x+': Math.PI / 2, 'x-': -Math.PI / 2, 'z+': 0, 'z-': Math.PI };

export function spans(from: number, to: number, gaps: [number, number][] = []): [number, number][] {
  let open: [number, number][] = [[from, to]];
  for (const [g0, g1] of gaps) {
    open = open.flatMap(([a, b]): [number, number][] => {
      if (g1 <= a || g0 >= b) return [[a, b]];
      const pieces: [number, number][] = [
        [a, Math.max(a, g0)],
        [Math.min(b, g1), b],
      ];
      return pieces.filter(([start, end]) => end - start > 0.5);
    });
  }
  return open;
}

function stand(b: ParkBuilder, piece: Piece<'stand'>, palette: StadiumPalette) {
  const concrete = b.paint(palette.concrete);
  const seat = b.paint(palette.seat, 0.6);
  const glow = palette.glow ? b.glow(palette.glow) : null;
  const acrossZ = piece.facing === 'z+' || piece.facing === 'z-';
  const [d0, d1] = acrossZ ? [piece.z0, piece.z1] : [piece.x0, piece.x1];
  const [l0, l1] = acrossZ ? [piece.x0, piece.x1] : [piece.z0, piece.z1];
  const frontLow = piece.facing === 'x-' || piece.facing === 'z-';
  const depth = (d1 - d0) / piece.rows;
  const at = (k: number): [number, number] => (frontLow ? [d0 + k * depth, d0 + (k + 1) * depth] : [d1 - (k + 1) * depth, d1 - k * depth]);
  const place = (material: THREE.Material, a0: number, a1: number, y0: number, y1: number, s0: number, s1: number, collide: boolean) =>
    acrossZ ? b.block(material, s0, s1, y0, y1, a0, a1, collide) : b.block(material, a0, a1, y0, y1, s0, s1, collide);
  const top = piece.base + (piece.rows - 1) * piece.rise;
  for (const [s0, s1] of spans(l0, l1, piece.gaps)) {
    for (let k = 0; k < piece.rows; k++) {
      const [a0, a1] = at(k);
      const height = piece.base + k * piece.rise;
      place(concrete, a0, a1, 0, height, s0, s1, true);
      const front = frontLow ? a0 : a1;
      const lip = frontLow ? [front + 0.15, front + 0.6] : [front - 0.6, front - 0.15];
      place(seat, lip[0] ?? 0, lip[1] ?? 0, height, height + 0.14, s0 + 0.1, s1 - 0.1, false);
    }
    if (glow) {
      const [f0, f1] = at(0);
      const edge = frontLow ? f0 : f1;
      place(glow, edge - 0.04, edge + 0.04, piece.base - 0.12, piece.base, s0, s1, false);
    }
    if (!piece.roof) continue;
    const back = frontLow ? d1 : d0;
    const roofY = top + 3.2;
    const reach = (d1 - d0) * 0.72;
    const [r0, r1] = frontLow ? [d1 - reach, d1] : [d0, d0 + reach];
    place(b.paint(palette.roof, 0.6), r0, r1, roofY, roofY + 0.25, s0, s1, false);
    if (glow) place(glow, frontLow ? r0 - 0.05 : r1 - 0.05, frontLow ? r0 + 0.05 : r1 + 0.05, roofY - 0.06, roofY, s0, s1, false);
    const steel = b.paint(palette.steel, 0.5, 0.4);
    const [p0, p1] = frontLow ? [back - POST_INSET - POST, back - POST_INSET] : [back + POST_INSET, back + POST_INSET + POST];
    const posts = Math.max(2, Math.round((s1 - s0) / 7) + 1);
    for (let n = 0; n < posts; n++) {
      const s = s0 + 0.2 + ((s1 - s0 - 0.4) * n) / (posts - 1);
      place(steel, p0, p1, top, roofY - 0.29, s - POST / 2, s + POST / 2, true);
    }
    place(steel, p0, p1, roofY - 0.3, roofY + 0.05, s0 + 0.05, s1 - 0.05, false);
  }
}

/** The frame seat rows are built in, turned along their front edge: local +X runs along it and +Z back, away from the field. */
export function seatAxes(from: [number, number], to: [number, number]): { x: number; z: number; turn: number; length: number } {
  let [a, c] = [from, to];
  const outward = (p: [number, number], q: [number, number]) => -(q[1] - p[1]) * (p[0] + q[0]) + (q[0] - p[0]) * (p[1] + q[1]);
  if (outward(a, c) < 0) [a, c] = [c, a];
  const dx = c[0] - a[0];
  const dz = c[1] - a[1];
  return { x: a[0], z: a[1], turn: Math.atan2(-dz, dx), length: Math.hypot(dx, dz) };
}

function seatFrame(b: ParkBuilder, from: [number, number], to: [number, number]): { frame: THREE.Group; length: number } {
  const axes = seatAxes(from, to);
  return { frame: b.frame(axes.x, axes.z, axes.turn), length: axes.length };
}

const SEAT_CELL = 1.6;

function seats(b: ParkBuilder, piece: Piece<'seats'>, palette: StadiumPalette) {
  const { frame, length } = seatFrame(b, piece.from, piece.to);
  const concrete = b.paint(palette.concrete);
  const seat = b.paint(palette.seat, 0.6);
  const glow = palette.glow ? b.glow(palette.glow) : null;
  const row = piece.depth / piece.rows;
  const top = piece.base + (piece.rows - 1) * piece.rise;
  for (let k = 0; k < piece.rows; k++) {
    const height = piece.base + k * piece.rise;
    const z0 = k * row;
    b.box(concrete, length / 2, height / 2, z0 + row / 2, length, height, row, 0, frame);
    b.solidIn(frame, 0, length, 0, height, z0, z0 + row, SEAT_CELL);
    b.box(seat, length / 2, height + 0.07, z0 + 0.38, length - 0.2, 0.14, 0.45, 0, frame);
  }
  if (piece.base >= 3) b.box(glow ?? b.paint(palette.trim, 0.6), length / 2, piece.base - 0.35, -0.02, length, 0.3, 0.06, 0, frame, false);
  else if (glow) b.box(glow, length / 2, piece.base - 0.06, -0.02, length, 0.12, 0.06, 0, frame, false);
  if (!piece.roof) return;
  const roofY = top + 3.2;
  const reach = piece.depth * 0.72;
  b.box(b.paint(palette.roof, 0.6), length / 2, roofY + 0.12, piece.depth - reach / 2, length, 0.25, reach, 0, frame);
  if (glow) b.box(glow, length / 2, roofY - 0.03, piece.depth - reach, length, 0.06, 0.1, 0, frame, false);
  const steel = b.paint(palette.steel, 0.5, 0.4);
  const postZ = piece.depth - POST_INSET - POST / 2;
  const posts = Math.max(2, Math.round(length / 7) + 1);
  for (let n = 0; n < posts; n++) {
    const x = 0.2 + ((length - 0.4) * n) / (posts - 1);
    const rise = roofY - 0.29 - top;
    b.box(steel, x, top + rise / 2, postZ, POST, rise, POST, 0, frame);
    b.solidIn(frame, x - POST / 2, x + POST / 2, top, roofY, postZ - POST / 2, postZ + POST / 2);
  }
  b.box(steel, length / 2, roofY - 0.125, postZ, length - 0.1, 0.35, POST, 0, frame);
}

/** A flat concourse walkway between two decks of seats, built like seats along its front edge. */
function deck(b: ParkBuilder, piece: Piece<'deck'>, palette: StadiumPalette) {
  const { frame, length } = seatFrame(b, piece.from, piece.to);
  b.box(b.paint(palette.concrete), length / 2, piece.height / 2, piece.depth / 2, length, piece.height, piece.depth, 0, frame);
  b.solidIn(frame, 0, length, 0, piece.height, 0, piece.depth, SEAT_CELL);
  const flip = Math.abs(frame.position.x - piece.from[0]) > 0.01 || Math.abs(frame.position.z - piece.from[1]) > 0.01;
  const rail = b.paint(palette.steel, 0.5, 0.4);
  for (const [r0, r1] of piece.rails ?? []) {
    const [x0, x1] = flip ? [length - r1, length - r0] : [r0, r1];
    b.box(rail, (x0 + x1) / 2, piece.height + 1.05, piece.depth - 0.1, x1 - x0, 0.08, 0.08, 0, frame);
    b.box(b.paint(palette.wall), (x0 + x1) / 2, piece.height + 0.35, piece.depth - 0.1, x1 - x0, 0.7, 0.12, 0, frame);
    b.solidIn(frame, x0, x1, piece.height, piece.height + 1.1, piece.depth - 0.2, piece.depth, SEAT_CELL);
  }
}

function scoreboard(b: ParkBuilder, piece: Piece<'scoreboard'>, palette: StadiumPalette): ScoreboardFace {
  const frame = b.frame(piece.x, piece.z, Math.atan2(-piece.x, -piece.z));
  const steel = b.paint(palette.steel, 0.5, 0.4);
  const { width, height, raise, style } = piece;
  const hologram = style === 'hologram';
  for (const side of [-1, 1]) {
    b.box(steel, side * width * 0.32, raise / 2, -0.3, 0.5, raise, 0.5, 0, frame);
    b.solidIn(frame, side * width * 0.32 - 0.3, side * width * 0.32 + 0.3, 0, raise, -0.6, 0);
  }
  const accent = palette.glow ?? palette.trim;
  const face = new ScoreboardFace(style, palette.board, accent);
  const { texture } = face;
  if (hologram) {
    const emitter = b.glow(accent);
    const middle = raise + 0.2 + height / 2;
    b.box(b.paint(palette.board, 0.4), 0, raise - 0.4, -0.3, width + 0.6, 0.8, 1.2, 0, frame);
    b.box(b.paint(palette.board, 0.6), 0, middle, -0.6, width + 0.4, height + 0.3, 0.5, 0, frame);
    b.box(emitter, 0, raise + 0.02, -0.3, width, 0.06, 0.4, 0, frame, false);
    b.box(emitter, 0, raise + height + 0.38, -0.3, width, 0.06, 0.2, 0, frame, false);
    for (const side of [-1, 1]) b.box(emitter, side * (width / 2 + 0.17), middle, -0.3, 0.06, height + 0.3, 0.2, 0, frame, false);
    b.screen(texture, 0, middle, -0.3, width, height, frame);
    return face;
  }
  b.box(b.paint(palette.board, 0.7), 0, raise + height / 2, -0.3, width + 0.5, height + 0.5, 0.5, 0, frame);
  if (style === 'jumbo') b.box(b.paint(palette.trim, 0.5), 0, raise + height + 0.7, -0.3, width + 0.5, 0.9, 0.55, 0, frame);
  if (style === 'simple' || style === 'proper') b.face(texture, 0, raise + height / 2, -0.04, width, height, frame);
  else b.screen(texture, 0, raise + height / 2, -0.04, width, height, frame);
  return face;
}

function building(b: ParkBuilder, piece: Piece<'building'>, palette: StadiumPalette) {
  const { x0, x1, z0, z1, height } = piece;
  const raise = piece.raise ?? 0;
  const wall = b.paint(palette.wall);
  b.block(wall, x0, x1, raise, raise + height, z0, z1, raise === 0);
  b.block(b.paint(palette.roof, 0.6), x0 - 0.2, x1 + 0.2, raise + height, raise + height + 0.3, z0 - 0.2, z1 + 0.2, false);
  b.block(palette.glow ? b.glow(palette.glow) : b.paint(palette.trim, 0.6), x0 - 0.05, x1 + 0.05, raise + height - 0.45, raise + height - 0.2, z0 - 0.05, z1 + 0.05, false);
  if (height >= 3) {
    const glass = b.paint(palette.glass, 0.2, 0.3);
    b.block(glass, x0 - 0.04, x1 + 0.04, raise + height * 0.4, raise + height * 0.72, z0 - 0.04, z1 + 0.04, false);
  }
  if (raise > 0) {
    const steel = b.paint(palette.steel, 0.5, 0.4);
    for (const x of [x0 + 0.3, x1 - 0.3]) for (const z of [z0 + 0.3, z1 - 0.3]) b.block(steel, x - 0.2, x + 0.2, 0, raise, z - 0.2, z + 0.2, true);
  }
  if (!piece.sign || !piece.signFacing) return;
  const facing = piece.signFacing;
  const cx = facing === 'x+' ? x1 + 0.08 : facing === 'x-' ? x0 - 0.08 : (x0 + x1) / 2;
  const cz = facing === 'z+' ? z1 + 0.08 : facing === 'z-' ? z0 - 0.08 : (z0 + z1) / 2;
  const span = facing === 'x+' || facing === 'x-' ? z1 - z0 : x1 - x0;
  const signWidth = Math.min(span * 0.6, 14);
  const frame = b.frame(cx, cz, FACING_TURN[facing]);
  b.face(signTexture(piece.sign, palette.board, '#f4f1e8', 'bold 64px sans-serif'), 0, raise + height * 0.85 - 0.6, 0, signWidth, signWidth / 4, frame);
}

function ground(b: ParkBuilder, piece: Piece<'ground'>, palette: StadiumPalette) {
  const { x0, x1, z0, z1, surface } = piece;
  if (surface === 'plaza') {
    b.block(b.paint(palette.plaza, 0.95), x0, x1, -CURB_HEIGHT, 0, z0, z1, true);
    return;
  }
  const geometry = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2);
  let material: THREE.Material = b.paint(palette.lawn, 1);
  if (surface === 'parking') {
    const texture = parkingTexture();
    texture.repeat.set((x1 - x0) / 5, (z1 - z0) / 12);
    material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.95 });
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set((x0 + x1) / 2, 0.006, (z0 + z1) / 2);
  b.add(mesh, b.group, false);
}

function arch(b: ParkBuilder, piece: Piece<'arch'>, palette: StadiumPalette) {
  const wall = b.paint(palette.wall);
  const half = piece.width / 2;
  const frame = b.frame(piece.x, piece.z, piece.turn ?? 0);
  for (const side of [-1, 1]) {
    b.box(wall, side * half, 3.5, 0, 1.2, 7, 1.2, 0, frame);
    b.solidIn(frame, side * half - 0.6, side * half + 0.6, 0, 7, -0.6, 0.6);
  }
  const beam = palette.glow ? b.glow(palette.glow) : b.paint(palette.trim, 0.6);
  b.box(beam, 0, 7.3, 0, piece.width + 1.6, 0.6, 1, 0, frame);
  const sign = signTexture(piece.text, palette.board, '#f4f1e8', 'bold 70px sans-serif');
  for (const turn of [0, Math.PI]) {
    const face = b.frame(piece.x, piece.z, (piece.turn ?? 0) + turn);
    b.face(sign, 0, 6.2, 0.62, piece.width - 1, (piece.width - 1) / 4.5, face);
  }
}

const STEP_RISE = 0.42;
const STEP_TREAD = 0.6;

/** A solid flight of steps no higher than the player can step, with a parapet each side and a landing at the top. */
function stairs(b: ParkBuilder, piece: Piece<'stairs'>, palette: StadiumPalette) {
  const concrete = b.paint(palette.concrete);
  const edge = palette.glow ? b.glow(palette.glow) : b.paint(palette.trim, 0.6);
  const frame = b.frame(piece.x, piece.z, piece.turn);
  const count = Math.ceil(piece.height / STEP_RISE - 1e-6);
  const rise = piece.height / count;
  const half = piece.width / 2;
  for (let k = 1; k <= count; k++) {
    const z0 = (k - 1) * STEP_TREAD;
    const z1 = k * STEP_TREAD + (k === count ? piece.landing : 0);
    const top = k * rise;
    b.box(concrete, 0, top / 2, (z0 + z1) / 2, piece.width, top, z1 - z0, 0, frame);
    b.solidIn(frame, -half, half, 0, top, z0, z1);
    b.box(edge, 0, top + 0.004, z0 + 0.04, piece.width, 0.008, 0.08, 0, frame, false);
  }
  const length = count * STEP_TREAD + piece.landing;
  const run = count * STEP_TREAD;
  const slope = Math.atan2(piece.height, run);
  for (const side of [-1, 1]) {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1, Math.hypot(run, piece.height)), b.paint(palette.wall));
    parapet.position.set(side * (half + 0.1), piece.height / 2 + 0.5, run / 2);
    parapet.rotation.x = -slope;
    b.add(parapet, frame);
  }
  const guard = piece.guard * (half + 0.1);
  b.box(b.paint(palette.wall), guard, piece.height + 0.5, run - STEP_TREAD + (piece.landing + STEP_TREAD) / 2, 0.2, 1, piece.landing + STEP_TREAD, 0, frame);
  b.solidIn(frame, guard - 0.1, guard + 0.1, piece.height, piece.height + 1.1, run - STEP_TREAD, length);
}

/** A concession stand: back and side walls, a counter at the front, an awning and its sign from the shared atlas. */
function stall(b: ParkBuilder, piece: Piece<'stall'>, palette: StadiumPalette, signs: THREE.Material, row: number, rows: number) {
  const frame = b.frame(piece.x, piece.z, piece.turn, piece.y);
  const wall = b.paint(palette.wall);
  const trim = palette.glow ? b.glow(palette.glow) : b.paint(palette.trim, 0.6);
  const half = STALL_WIDTH / 2;
  b.box(wall, 0, 1.3, -0.9, STALL_WIDTH, 2.6, 0.2, 0, frame);
  for (const side of [-1, 1]) b.box(wall, side * (half - 0.1), 1.3, 0, 0.2, 2.6, 2, 0, frame);
  b.box(b.paint(palette.concrete), 0, 0.52, 0.75, STALL_WIDTH - 0.4, 1.05, 0.5, 0, frame);
  b.box(b.paint(palette.steel, 0.4, 0.5), 0, 1.07, 0.75, STALL_WIDTH - 0.3, 0.04, 0.6, 0, frame);
  b.box(b.paint(palette.roof, 0.6), 0, 2.65, 0.4, STALL_WIDTH + 0.4, 0.1, 2.2, 0, frame);
  b.box(trim, 0, 2.55, 1.48, STALL_WIDTH + 0.4, 0.12, 0.06, 0, frame, false);
  b.box(b.glow('#fff4dc'), 0, 2.58, 0, STALL_WIDTH - 0.8, 0.03, 0.3, 0, frame, false);
  const geometry = new THREE.PlaneGeometry(STALL_WIDTH - 0.4, (STALL_WIDTH - 0.4) / 4);
  const uv = geometry.getAttribute('uv');
  for (let n = 0; n < uv.count; n++) uv.setY(n, 1 - (row + 1 - uv.getY(n)) / rows);
  const sign = new THREE.Mesh(geometry, signs);
  sign.position.set(0, 3.15, 1.2);
  b.add(sign, frame, false);
  b.box(b.paint(palette.steel, 0.5, 0.4), 0, 2.9, 1.15, STALL_WIDTH - 0.2, 0.5, 0.06, 0, frame);
  frame.updateMatrix();
  b.solidIn(frame, -half, half, 0, 2.7, -1, 1);
}

function halo(b: ParkBuilder, piece: Piece<'halo'>, palette: StadiumPalette) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(piece.radius, 1.2, 10, 160).rotateX(Math.PI / 2), b.glow(palette.glow ?? palette.trim));
  ring.position.set(0, piece.height, piece.z);
  b.add(ring, b.group, false);
}

function rocket(b: ParkBuilder, piece: Piece<'rocket'>, palette: StadiumPalette) {
  const { x, z } = piece;
  const concrete = b.paint(palette.concrete);
  const steel = b.paint(palette.steel, 0.5, 0.5);
  const white = b.paint(palette.wall, 0.5);
  const glow = b.glow(palette.glow ?? palette.trim);
  b.block(concrete, x - 9, x + 9, 0, 0.4, z - 9, z + 9, true);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 24, 24), white);
  body.position.set(x, 13.4, z);
  b.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(2, 6, 24), b.paint(palette.trim, 0.4));
  nose.position.set(x, 28.4, z);
  b.add(nose);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.6, 24), glow);
  band.position.set(x, 20, z);
  b.add(band, b.group, false);
  for (let n = 0; n < 4; n++) {
    const turn = (n * Math.PI) / 2;
    b.box(b.paint(palette.trim, 0.4), x + Math.sin(turn) * 2.6, 2.6, z + Math.cos(turn) * 2.6, 0.3, 4.4, 2, turn);
  }
  b.solid(x - 2, x + 2, 0, 30, z - 2, z + 2);
  const tx = x + 6;
  for (const dx of [-1.2, 1.2]) for (const dz of [-1.2, 1.2]) b.block(steel, tx + dx - 0.15, tx + dx + 0.15, 0.4, 30, z + dz - 0.15, z + dz + 0.15, false);
  for (let y = 3; y < 30; y += 3) b.block(steel, tx - 1.35, tx + 1.35, y, y + 0.2, z - 1.35, z + 1.35, false);
  b.block(steel, x + 2, x + 4.8, 24, 24.3, z - 0.3, z + 0.3, false);
  b.solid(tx - 1.4, tx + 1.4, 0, 30, z - 1.4, z + 1.4);
  if (piece.path === undefined) return;
  for (const side of [-1, 1]) b.block(glow, x + side * 2.2 - 0.08, x + side * 2.2 + 0.08, 0.005, 0.02, piece.path, z - 9, false);
}

export const STALL_WIDTH = 4;

/** Builds every piece of a tier's stadium around the field; returns the scoreboards' faces. */
export function buildStadium(b: ParkBuilder, look: TierLook): ScoreboardFace[] {
  const boards: ScoreboardFace[] = [];
  const stalls = look.pieces.filter((piece): piece is Piece<'stall'> => piece.kind === 'stall');
  const texts = [...new Set(stalls.map((piece) => piece.text))];
  const signs = stalls.length > 0 ? new THREE.MeshStandardMaterial({ map: signAtlas(texts, look.palette.board, '#f4f1e8', look.facilities.font), roughness: 0.6 }) : null;
  for (const piece of look.pieces) {
    if (piece.kind === 'stand') stand(b, piece, look.palette);
    else if (piece.kind === 'seats') seats(b, piece, look.palette);
    else if (piece.kind === 'deck') deck(b, piece, look.palette);
    else if (piece.kind === 'scoreboard') boards.push(scoreboard(b, piece, look.palette));
    else if (piece.kind === 'building') building(b, piece, look.palette);
    else if (piece.kind === 'hall') buildHallShell(b, piece, look.palette);
    else if (piece.kind === 'ground') ground(b, piece, look.palette);
    else if (piece.kind === 'arch') arch(b, piece, look.palette);
    else if (piece.kind === 'halo') halo(b, piece, look.palette);
    else if (piece.kind === 'stairs') stairs(b, piece, look.palette);
    else if (piece.kind === 'stall') {
      if (signs) stall(b, piece, look.palette, signs, texts.indexOf(piece.text), texts.length);
    }
    else rocket(b, piece, look.palette);
  }
  return boards;
}
