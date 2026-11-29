import * as THREE from 'three';
import type { BuildingFrame } from '../buildings/BuildingFrame.js';
import { between, pick, type Random } from '../random.js';
import { Decor } from './Decor.js';
import type { DressPlan, Side } from './DressPlan.js';
import { BAY, STOREY, windowFrame } from './facades.js';

const IRON = '#2a2b2d';
const CANVAS = '#eee6d4';
const FLOWERS = ['#c8434f', '#e7a1b0', '#f0c94a', '#8d5bb3', '#e86f3c', '#f4f1ea'];
const LEAVES = ['#3f6b35', '#4d7a3a', '#5a7f42', '#36573a'];
const POTS = ['#9a958c', '#a65a3a', '#3a3d40', '#6b5845'];
const HEADINGS: Record<Side, number> = { north: 0, south: Math.PI, west: Math.PI / 2, east: -Math.PI / 2 };

const tones = new Map<string, string>();
/** A colour made lighter or darker, as a hex string for the decor's vertex colours. */
export function tone(hex: string, by: number): string {
  const key = `${hex}:${by}`;
  let found = tones.get(key);
  if (!found) tones.set(key, (found = `#${new THREE.Color(hex).multiplyScalar(by).getHexString()}`));
  return found;
}

/** The frame of one face of a box building: origin at the face's foot, v into the building. */
export function faceFrame(plan: Pick<DressPlan, 'x' | 'z' | 'w' | 'd' | 'base' | 'height'>, side: Side): BuildingFrame {
  const across = side === 'north' || side === 'south';
  const x = side === 'west' ? plan.x - plan.w / 2 : side === 'east' ? plan.x + plan.w / 2 : plan.x;
  const z = side === 'north' ? plan.z - plan.d / 2 : side === 'south' ? plan.z + plan.d / 2 : plan.z;
  return { x, z, heading: HEADINGS[side], width: across ? plan.w : plan.d, depth: across ? plan.d : plan.w, base: plan.base, height: plan.height };
}

/** The centers across a face of every whole window in one storey, matching the facade texture's bays. */
export function windowColumns(width: number, x0: number, x1: number): number[] {
  const columns: number[] = [];
  for (let k = 0; k * BAY + x1 < width - 0.1; k++) columns.push(width / 2 - (k * BAY + (x0 + x1) / 2));
  return columns;
}

/** A striped canvas awning hung from the wall at `top`, sloping down as it reaches out, with a valance at the front. */
export function awning(decor: Decor, color: string, s0: number, s1: number, top: number, out: number, drop = 0.26, flap = 0.25) {
  const stripes = Math.min(13, Math.max(3, Math.round((s1 - s0) / 0.6)) | 1);
  const step = (s1 - s0) / stripes;
  const low = top - drop;
  for (let n = 0; n < stripes; n++) {
    const a = s0 + n * step;
    const b = a + step;
    const hex = n % 2 ? CANVAS : color;
    decor.quad('solid', hex, [a, top, 0], [b, top, 0], [b, low, -out], [a, low, -out], [0, out, -drop]);
    decor.quad('solid', hex, [a, low, -out], [b, low, -out], [b, low - flap, -out], [a, low - flap, -out], [0, 0, -1]);
  }
  const under = tone(color, 0.6);
  decor.quad('solid', under, [s0, top, 0], [s1, top, 0], [s1, low, -out], [s0, low, -out], [0, -out, drop]);
  decor.quad('solid', under, [s0, low, -out], [s1, low, -out], [s1, low - flap, -out], [s0, low - flap, -out], [0, 0, 1]);
}

/** A planter box with a shrub, standing on the ground in front of a wall. */
export function planter(decor: Decor, look: Random, s: number, base: number, width = 0.8) {
  const h = width / 2;
  const pot = pick(look, POTS);
  decor.box('detail', pot, s - h, s + h, base, base + 0.55, -0.6, -0.05, 'bw');
  decor.box('detail', pick(look, LEAVES), s - h + 0.07, s + h - 0.07, base + 0.55, base + 0.95 + look() * 0.25, -0.53, -0.12, 'b');
}

/** A wall lamp: a glowing box on a dark back plate. */
export function sconce(decor: Decor, s: number, y: number) {
  decor.box('glow', '#ffffff', s - 0.08, s + 0.08, y, y + 0.3, -0.16, 0, 'w');
}

function roof(decor: Decor, plan: DressPlan, look: Random) {
  const { w, d, base, height, style, palette, tier } = plan;
  const top = base + height;
  const kind = style.kind;
  decor.face({ x: plan.x, z: plan.z - d / 2, heading: 0 });
  const s = w / 2;
  const masonry = kind === 'render' || kind === 'brick';
  if (kind !== 'curtain' || look() < 0.5) {
    const rise = top + (kind === 'curtain' ? 1.1 : between(look, 0.45, 0.95));
    const rim = masonry ? palette.trim : tone(palette.wall, 0.86);
    const t = 0.24;
    decor.box('solid', rim, -s, s, top, rise, 0, t, 'bw');
    decor.box('solid', rim, -s, s, top, rise, d - t, d, 'bf');
    decor.box('solid', rim, -s, -s + t, top, rise, t, d - t, 'bfwr');
    decor.box('solid', rim, s - t, s, top, rise, t, d - t, 'bfwl');
  }
  if (tier) return;
  const spot = (margin: number): [number, number] => [between(look, -s + margin, s - margin), between(look, margin, d - margin)];
  if (masonry && height < 22) {
    for (let n = Math.floor(between(look, 1, 2.6)); n > 0; n--) {
      const [cs, cv] = spot(1.2);
      const rise = top + between(look, 1.1, 2.2);
      const brick = kind === 'brick' ? palette.wall : tone(palette.wall, 0.78);
      decor.box('solid', brick, cs - 0.35, cs + 0.35, top, rise, cv - 0.35, cv + 0.35, 'bt');
      decor.box('solid', tone(brick, 0.7), cs - 0.43, cs + 0.43, rise, rise + 0.12, cv - 0.43, cv + 0.43);
    }
  }
  if (masonry && height >= 12 && w > 8 && d > 8 && look() < 0.4) {
    const [cs, cv] = spot(2.2);
    const r = between(look, 1, 1.35);
    const legs = top + 1.6;
    for (const [ds, dv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) decor.beam('solid', IRON, [cs + ds * r * 0.6, top, cv + dv * r * 0.6], [cs + ds * r * 0.6, legs, cv + dv * r * 0.6], 0.14);
    decor.cylinder('solid', '#7a5a3e', cs, cv, legs, legs + 2.3, r, 8, 0);
    decor.cylinder('solid', '#4a4038', cs, cv, legs + 2.3, legs + 2.9, r + 0.06, 6, 0);
  }
  if (w > 8 && d > 8 && look() < 0.5) {
    const [cs, cv] = spot(2.2);
    decor.box('solid', tone(palette.wall, 0.82), cs - 1.1, cs + 1.1, top, top + 2.5, cv - 1, cv + 1);
  }
  for (let n = masonry ? Math.floor(look() * 2) : Math.floor(between(look, 1, 3.5)); n > 0; n--) {
    const [cs, cv] = spot(1.6);
    decor.box('detail', '#b9bcbe', cs - 0.8, cs + 0.8, top, top + 1, cv - 0.6, cv + 0.6);
    decor.quad('detail', '#3c3f42', [cs - 0.45, top + 1.01, cv - 0.4], [cs + 0.45, top + 1.01, cv - 0.4], [cs + 0.45, top + 1.01, cv + 0.4], [cs - 0.45, top + 1.01, cv + 0.4], [0, 1, 0]);
  }
}

/** Fire escape landings at every storey above the ground, with a stair between each and the next. */
function fireEscape(decor: Decor, s0: number, s1: number, base: number, floors: number) {
  for (let n = 1; n < floors; n++) {
    const y = base + n * STOREY;
    decor.box('solid', IRON, s0, s1, y - 0.06, y + 0.04, -1.1, 0, 'w');
    decor.beam('solid', IRON, [s0, y + 1, -1.1], [s1, y + 1, -1.1], 0.05);
    decor.beam('solid', IRON, [s0, y + 1, -1.1], [s0, y + 1, 0], 0.05);
    decor.beam('solid', IRON, [s1, y + 1, -1.1], [s1, y + 1, 0], 0.05);
    if (n < floors - 1) decor.beam('solid', IRON, [s0 + 0.3, y + 0.04, -0.6], [s1 - 0.3, y + STOREY - 0.06, -0.6], 0.16);
  }
}

function face(decor: Decor, plan: DressPlan, side: Side, entrance: Decor | null, look: Random, quota: { boxes: number; units: number }) {
  const frame = faceFrame(plan, side);
  decor.face(frame);
  entrance?.face(frame);
  const { style, palette, base, height } = plan;
  const kind = style.kind;
  const width = frame.width;
  const half = width / 2;
  const top = base + height;
  const floors = Math.floor((height - 0.4) / STOREY);
  const masonry = kind === 'render' || kind === 'brick';
  const ground = entrance ?? decor;

  const plinth = masonry ? tone(palette.trim, 0.72) : tone(palette.wall, 0.62);
  if (entrance) {
    ground.box('detail', plinth, -half, -1.0, base, base + 0.5, -0.07, 0, 'wbl');
    ground.box('detail', plinth, 1.0, half, base, base + 0.5, -0.07, 0, 'wbr');
  } else ground.box('detail', plinth, -half, half, base, base + 0.5, -0.07, 0, 'wblr');
  if (masonry) {
    ground.box('detail', palette.trim, -half, half, base + STOREY - 0.3, base + STOREY - 0.14, -0.1, 0, 'wlr');
    decor.box('detail', palette.trim, -half - 0.22, half + 0.22, top - 0.38, top, -0.28, 0, 'w');
    if (look() < (kind === 'brick' ? 0.35 : 0.15)) {
      for (const at of [-half + 0.25, half - 0.25]) decor.box('detail', tone(palette.trim, 0.92), at - 0.25, at + 0.25, base + 0.5, top - 0.38, -0.06, 0, 'wbt');
    }
  }

  if (kind === 'ribbon' && look() < 0.4) {
    for (let n = 0; n < floors; n++) decor.box('detail', tone(palette.frame, 1.2), -half, half, base + n * STOREY + 2.6, base + n * STOREY + 2.7, -0.5, 0, 'wlr');
  }
  if (kind === 'curtain' && look() < 0.6) {
    for (let k = 1; k * BAY < width - 0.5; k++) {
      const at = half - k * BAY;
      decor.box('detail', tone(palette.frame, 1.35), at - 0.05, at + 0.05, base + STOREY, top, -0.4, 0, 'wb');
    }
  }

  const frameOf = (row: number) => windowFrame(kind, row);
  const first = frameOf(0);
  if (!first || floors < 2) return;
  if (kind === 'brick' && !entrance && floors >= 3 && look() < 0.45) {
    const columns = windowColumns(width, first[0], first[1]);
    const k = Math.floor(look() * Math.max(1, columns.length - 1));
    const [a, b] = [columns[k + 1], columns[k]];
    if (a !== undefined && b !== undefined) {
      const span = (first[1] - first[0]) / 2 + 0.3;
      fireEscape(decor, a - span, b + span, base, Math.min(floors, 8));
      return;
    }
  }
  const balconies = kind === 'render' && floors >= 3 && look() < 0.35;
  const parity = Math.floor(look() * 2);
  for (let n = entrance ? 2 : 1; n < Math.min(floors, balconies ? 5 : 7); n++) {
    const pane = frameOf(n);
    if (!pane) continue;
    const [x0, x1, sill] = pane;
    const y = base + n * STOREY + sill;
    const across = (x1 - x0) / 2;
    windowColumns(width, x0, x1).forEach((c, k) => {
      if (balconies && (k + parity) % 2 === 0) {
        const rail = palette.frame;
        decor.box('solid', palette.trim, c - across - 0.35, c + across + 0.35, y - 0.32, y - 0.18, -1, 0, 'w');
        decor.box('solid', rail, c - across - 0.35, c + across + 0.35, y - 0.18, y + 0.75, -1, -0.95, 'bt');
        return;
      }
      if (masonry && n <= 3 && quota.boxes > 0 && look() < 0.3) {
        quota.boxes--;
        const bloom = new THREE.Color(pick(look, LEAVES)).lerp(new THREE.Color(pick(look, FLOWERS)), 0.55);
        decor.box('detail', pick(look, ['#6b4a33', '#a65a3a', '#e9e4da']), c - across, c + across, y - 0.26, y, -0.32, 0, 'wt');
        decor.box('detail', `#${bloom.getHexString()}`, c - across + 0.04, c + across - 0.04, y, y + 0.2, -0.29, -0.04, 'bw');
        return;
      }
      if (kind !== 'curtain' && quota.units > 0 && look() < 0.06) {
        quota.units--;
        decor.box('detail', '#d2d4d1', c - 0.36, c + 0.36, y - 0.55, y - 0.08, -0.5, 0, 'w');
        decor.quad('detail', '#55595c', [c - 0.28, y - 0.48, -0.505], [c + 0.28, y - 0.48, -0.505], [c + 0.28, y - 0.15, -0.505], [c - 0.28, y - 0.15, -0.505], [0, 0, -1]);
      }
    });
  }
}

/** The entrance of a building nobody has opened: a door surround, a step, lamps, and a canopy or planters. */
function entranceOf(decor: Decor, plan: DressPlan, width: number, look: Random, covered: boolean) {
  const { base, palette } = plan;
  const trim = plan.style.kind === 'curtain' || plan.style.kind === 'ribbon' ? tone(palette.frame, 1.1) : palette.trim;
  decor.box('detail', trim, -1.0, -0.8, base, base + 2.5, -0.12, 0, 'wbt');
  decor.box('detail', trim, 0.8, 1.0, base, base + 2.5, -0.12, 0, 'wbt');
  decor.box('detail', trim, -1.08, 1.08, base + 2.5, base + 2.8, -0.15, 0, 'w');
  decor.box('detail', tone(palette.trim, 0.7), -1.15, 1.15, base, base + 0.12, -0.6, 0, 'wb');
  if (!covered && look() < 0.55) {
    const hood = look() < 0.5 ? IRON : palette.frame;
    decor.box('solid', hood, -1.45, 1.45, base + 2.9, base + 3.04, -1.15, 0, 'w');
    for (const at of [-1.25, 1.25]) decor.beam('solid', hood, [at, base + 2.35, 0], [at, base + 2.9, -0.95], 0.06);
  }
  for (const at of [-1.3, 1.3]) sconce(decor, at, base + 1.9);
  if (width / 2 > 3.4 && look() < 0.5) for (const at of [-2.2, 2.2]) planter(decor, look, at, base);
}

/**
 * The street front of a store or landmark around its real doorway: a striped awning under the sign when the door is a
 * person's, lamps either side, a frame for a plain door, and planters where there is room clear of a drive-in door.
 */
export function storefront(
  decor: Decor,
  look: Random,
  front: { width: number; base: number; door: { width: number; height: number }; color: string; sign: number; awning: boolean; frame: boolean; planters?: number | undefined },
) {
  const { width, base, door, color } = front;
  const half = door.width / 2;
  const driveIn = door.width >= 4;
  if (front.frame) {
    decor.box('detail', IRON, -half - 0.16, -half, base, base + door.height, -0.1, 0, 'wbt');
    decor.box('detail', IRON, half, half + 0.16, base, base + door.height, -0.1, 0, 'wbt');
    decor.box('detail', IRON, -half - 0.16, half + 0.16, base + door.height, base + door.height + 0.16, -0.1, 0, 'w');
  }
  const top = Math.min(front.sign - 0.05, base + door.height + 0.45);
  if (front.awning && !driveIn && top - 0.45 > base + door.height - 0.1) awning(decor, color, -half - 0.9, half + 0.9, top, 1.2, 0.24, 0.2);
  for (const side of [-1, 1]) sconce(decor, side * (half + 0.45), base + Math.min(door.height - 0.55, 2.1));
  const at = half + (front.planters ?? (driveIn ? 1.7 : 1.3));
  if (at + 0.6 < width / 2) for (const side of [-1, 1]) planter(decor, look, side * at, base);
}

/**
 * Everything on the outside of one city building: the roof's parapet and clutter, bands and corners on its street
 * faces, window boxes, balconies, fire escapes and air conditioners above, awnings, and its entrance. What stands
 * on the door face's ground floor goes in `entrance`, so it can go away with the building's own box.
 */
export function dressBuilding(plan: DressPlan, look: Random): { standing: Decor; entrance: Decor } {
  const standing = new Decor();
  const entrance = new Decor();
  roof(standing, plan, look);
  const quota = { boxes: 4, units: 2 };
  for (const { side, awning: color } of plan.streets) {
    const door = side === plan.door;
    face(standing, plan, side, door ? entrance : null, look, quota);
    const width = faceFrame(plan, side).width;
    if (color) awning(standing, color, -width * 0.4, width * 0.4, plan.base + 3.23, 1.5);
    if (door) entranceOf(entrance, plan, width, look, color !== null);
  }
  return { standing, entrance };
}
