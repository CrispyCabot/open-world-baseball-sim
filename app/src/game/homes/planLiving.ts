import type { LocalRect } from '../buildings/LocalRect.js';
import type { HomeLook } from './HomeLook.js';
import type { LivingLayout } from './LivingLayout.js';

const FRIDGE = 0.8;
const NIGHTSTAND = 0.45;
const BED_LENGTH = 2.1;
const SOFA_DEPTH = 0.9;
const TV_STAND = 0.45;

/**
 * Kitchen in the front left corner, bed with its head on the front wall in the right corner, and the TV on the left
 * wall facing a sofa across the room, all clear of the walkway to the elevator at the back.
 */
export function planLiving(room: LocalRect, look: HomeLook): LivingLayout {
  const { s0, s1, v0, v1 } = room;
  const width = s1 - s0;
  const depth = v1 - v0;
  const counter = Math.min(3, Math.max(1.3, width * 0.28));
  const kitchen = { s0, s1: s0 + FRIDGE + counter };
  const side = look.bed.nightstands ? NIGHTSTAND + 0.1 : 0.15;
  const bedWidth = Math.min(look.bed.width, s1 - side - (kitchen.s1 + 0.35 + (look.bed.nightstands ? NIGHTSTAND + 0.05 : 0)));
  const bed = { s0: s1 - side - bedWidth, s1: s1 - side, v0, v1: v0 + BED_LENGTH };
  const size = look.tv.size;
  const tv = { v: v0 + Math.min(Math.max(depth * 0.58, 1 + size / 2 + 0.9), depth - size / 2 - 0.6) };
  const view = Math.min(3.4, Math.max(2.2, width * 0.42));
  const length = Math.min(look.sofa.length, depth - 1.2, 2 * (tv.v - bed.v1 - 0.2), 2 * (v1 - 1.1 - tv.v));
  const sofaS = s0 + TV_STAND + view;
  const sofa = { s0: sofaS, s1: sofaS + SOFA_DEPTH, v0: tv.v - length / 2, v1: tv.v + length / 2 };
  const table = { s0: s0 + TV_STAND + view * 0.35, s1: s0 + TV_STAND + view * 0.75, v0: tv.v - 0.45, v1: tv.v + 0.45 };
  let dining: LocalRect | null = null;
  const free = { s0: sofa.s1 + 0.7, s1: s1 - 0.5 };
  if (look.dining && free.s1 - free.s0 >= 2.6) {
    const mid = (free.s0 + free.s1) / 2;
    const at = Math.max(bed.v1 + 0.9, tv.v - 0.45);
    if (at + 1.5 <= v1) dining = { s0: mid - 0.7, s1: mid + 0.7, v0: at, v1: at + 0.9 };
  }
  const chair = sofa.v1 + 0.3;
  const armchair = look.sofa.armchair && v1 - 1 - (chair + 0.8) >= 0 ? { s0: table.s0, s1: table.s0 + 0.8, v0: chair, v1: chair + 0.8 } : null;
  return { kitchen, bed, tv, sofa, table, dining, armchair };
}
