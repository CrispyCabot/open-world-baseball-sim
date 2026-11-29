import { SHOP_KINDS, STORE_BRANDS, STORE_KIND_NAMES, type StoreKind } from '@owbs/shared';
import { createRandom, pick, type Random } from '../random.js';
import type { BuildingPlan } from './BuildingPlan.js';
import type { BuildingRecord } from './BuildingRecord.js';
import type { FloorPlan } from './FloorPlan.js';
import { frameOf } from './frame.js';
import { hashString } from './hash.js';
import type { LocalRect } from './LocalRect.js';
import type { SlotPlan } from './SlotPlan.js';
import type { StoreFrontPlan } from './StoreFrontPlan.js';

export const INTERIOR_FLOOR = 4;
export const SHELL_WALL = 0.3;
export const PARTITION = 0.15;
export const SLAB = 0.25;
const CORRIDOR = 2.8;
const SINGLE_CORRIDOR = 2.4;
const LOBBY = 2.2;
const STORE_MIN = 4.4;
const ELEVATOR_DEPTH = 2.2;
const SLOT_SPACING = 1;
const ROWS = [1.0, 1.7];
const MAX_SLOTS = 24;
/** From the bay to the elevator, room for the customizing camera to circle the car. */
const GARAGE_CLEARANCE = 6;
/** A whole-floor store's wall, kept under the save's 64 slots a store. */
const FLOOR_SLOTS = 40;
const SHOWROOM_LANE = 1.7;
const SHOWROOM_COLUMN = 3;
const SHOWROOM_ROW = 6.4;
const CAR_HALF_WIDTH = 1.25;
/** The main display's turntable reaches into the drive-out lane up to here, leaving room for a car to pass. */
const DISPLAY_LANE = 1.35;
const DISPLAY_RADIUS = 2.8;
const KIND_WEIGHTS: [StoreKind, number][] = SHOP_KINDS.map((kind) => [kind, kind === 'jewelry' ? 1.4 : kind === 'barber' ? 0.8 : 3]);
const BUILDING_NAMES = ['Market Arcade', 'Union Galleria', 'Elm Court Shops', 'Harbour Plaza', 'Grand Mercantile', 'Corner Exchange', 'Maple Row Shops', 'The Bullpen Mall', 'Diamond Square', 'Clubhouse Arcade'];

function weightedKind(random: Random): StoreKind {
  const total = KIND_WEIGHTS.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;
  for (const [kind, weight] of KIND_WEIGHTS) {
    roll -= weight;
    if (roll <= 0) return kind;
  }
  return 'grocery';
}

function shuffle<T>(random: Random, list: T[]): T[] {
  for (let n = list.length - 1; n > 0; n--) {
    const k = Math.floor(random() * (n + 1));
    [list[n], list[k]] = [list[k] as T, list[n] as T];
  }
  return list;
}

function along(from: number, to: number, spacing: number): number[] {
  const count = Math.floor((to - from) / spacing) + 1;
  if (count <= 0) return [];
  const start = (from + to) / 2 - ((count - 1) * spacing) / 2;
  return Array.from({ length: count }, (_, n) => start + n * spacing);
}

export function corridorOf(width: number): { s0: number; s1: number } {
  const half = width / 2 - SHELL_WALL;
  return half * 2 >= 9.6 ? { s0: -CORRIDOR / 2, s1: CORRIDOR / 2 } : { s0: -half, s1: -half + SINGLE_CORRIDOR };
}

export function elevatorOf(corridor: { s0: number; s1: number }, depth: number): LocalRect {
  const end = depth - SHELL_WALL;
  return { s0: corridor.s0 + 0.2, s1: corridor.s1 - 0.2, v0: end - ELEVATOR_DEPTH, v1: end };
}

/** A ground floor that is one room: the mechanic's garage with its bay, or the gym or batting cages with nothing on the walls. */
function planHall(record: BuildingRecord, kind: 'mechanic' | 'gym' | 'cages', width: number, depth: number, base: number): FloorPlan {
  const random = createRandom(record.seed ^ hashString(kind === 'mechanic' ? 'garage' : kind));
  const half = width / 2 - SHELL_WALL;
  const corridor = corridorOf(width);
  const elevator = elevatorOf(corridor, depth);
  const rect = { s0: -half, s1: half, v0: SHELL_WALL, v1: depth - SHELL_WALL };
  const garage = kind === 'mechanic';
  const store: StoreFrontPlan = {
    id: `${record.id}/0/0`,
    kind,
    name: pick(random, STORE_BRANDS[kind]),
    floor: 0,
    rect,
    facing: 1,
    slots: garage ? roomSlots(half, depth, elevator, SLOT_SPACING * 1.2) : [],
    counter: { s: -half + 1.1, v: SHELL_WALL + 1.4 },
  };
  const center = (corridor.s0 + corridor.s1) / 2;
  const bayS = Math.abs(center) < 1 ? 0 : besideElevator(half);
  return {
    floor: 0,
    y: base,
    corridor,
    elevator,
    call: { s: center, v: elevator.v0 - 0.9 },
    stores: [store],
    hall: kind,
    garage: garage ? { s: bayS, v: Math.min(depth / 2, elevator.v0 - GARAGE_CLEARANCE), heading: Math.PI } : null,
  };
}

/** With the elevator against one side, the bay sits in the middle of what is left. */
function besideElevator(half: number): number {
  return (-half + SINGLE_CORRIDOR + half) / 2;
}

/**
 * The store the old shop-per-cell layout put first on this floor: its id, kind and name, replayed from the same seed
 * so a floor's one store keeps the id, kind and name a save may already own.
 */
function legacyStore(record: BuildingRecord, floor: number, width: number, depth: number): { id: string; kind: StoreKind; name: string } {
  const random = createRandom(record.seed ^ hashString(`floor:${floor}`));
  const columns = width - 2 * SHELL_WALL >= 9.6 ? 2 : 1;
  const count = Math.max(1, Math.floor((depth - SHELL_WALL - (SHELL_WALL + LOBBY)) / STORE_MIN));
  const cells = columns * count;
  const pizzaHere = record.role === 'pizza' && floor === 0;
  const wanted = 1 + Math.floor(random() * cells);
  const order = shuffle(random, Array.from({ length: cells }, (_, index) => index));
  if (pizzaHere) order.unshift(...order.splice(order.indexOf(0), 1));
  const first = order[0] ?? 0;
  const chosen = new Set(order.slice(0, wanted));
  for (let index = 0; index < cells; index++) {
    if (!chosen.has(index)) continue;
    const kind = pizzaHere && index === 0 ? 'pizza' : weightedKind(random);
    const name = kind === 'pizza' ? STORE_KIND_NAMES.pizza : pick(random, STORE_BRANDS[kind]);
    if (index === first) return { id: `${record.id}/${floor}/${index}`, kind, name };
  }
  return { id: `${record.id}/${floor}/0`, kind: 'grocery', name: pick(random, STORE_BRANDS.grocery) };
}

/** Wall slots spread evenly along both side walls and the back wall either side of the elevator, two rows high. */
function roomSlots(half: number, depth: number, elevator: LocalRect, spacing = 0, max = MAX_SLOTS): SlotPlan[] {
  const runs = [
    { from: SHELL_WALL + 2.5, to: depth - SHELL_WALL - 0.8, at: (v: number): Omit<SlotPlan, 'y'> => ({ s: -half + 0.22, v, heading: Math.PI / 2 }) },
    { from: SHELL_WALL + 2.5, to: depth - SHELL_WALL - 0.8, at: (v: number): Omit<SlotPlan, 'y'> => ({ s: half - 0.22, v, heading: -Math.PI / 2 }) },
    { from: -half + 1, to: elevator.s0 - 0.5, at: (s: number): Omit<SlotPlan, 'y'> => ({ s, v: depth - SHELL_WALL - 0.22, heading: Math.PI }) },
    { from: elevator.s1 + 0.5, to: half - 1, at: (s: number): Omit<SlotPlan, 'y'> => ({ s, v: depth - SHELL_WALL - 0.22, heading: Math.PI }) },
  ].filter((run) => run.to - run.from > 0.5);
  const perRow = max / ROWS.length;
  const count = (step: number) => runs.reduce((sum, run) => sum + along(run.from, run.to, step).length, 0);
  let step = spacing || Math.max(SLOT_SPACING, runs.reduce((sum, run) => sum + run.to - run.from, 0) / perRow);
  // Tighten the spacing until a row holds its share, as each wall run rounds its count down.
  while (!spacing && step > SLOT_SPACING && count(step) < perRow) step = Math.max(SLOT_SPACING, step * 0.95);
  const slots: SlotPlan[] = [];
  for (const y of ROWS) for (const run of runs) for (const t of along(run.from, run.to, step)) slots.push({ ...run.at(t), y });
  return slots.slice(0, max);
}

/** Every floor is one store: the whole room, the elevator at the back and the counter by the way in. */
function planFloor(record: BuildingRecord, floor: number, width: number, depth: number, base: number): FloorPlan {
  const role = record.role;
  if ((role === 'mechanic' || role === 'gym' || role === 'cages') && floor === 0) return planHall(record, role, width, depth, base);
  const half = width / 2 - SHELL_WALL;
  const corridor = corridorOf(width);
  const elevator = elevatorOf(corridor, depth);
  const { id, kind, name } = legacyStore(record, floor, width, depth);
  const store: StoreFrontPlan = {
    id,
    kind,
    name,
    floor,
    rect: { s0: -half, s1: half, v0: SHELL_WALL, v1: depth - SHELL_WALL },
    facing: 1,
    slots: kind === 'barber' ? [] : roomSlots(half, depth, elevator, 0, FLOOR_SLOTS),
    counter: { s: -half + 1.1, v: SHELL_WALL + 1.4 },
  };
  return {
    floor,
    y: base + floor * INTERIOR_FLOOR,
    corridor,
    elevator,
    call: { s: (corridor.s0 + corridor.s1) / 2, v: elevator.v0 - 0.9 },
    stores: [store],
    hall: null,
    garage: null,
  };
}

/** Car bays in columns either side of a lane from the door to the bay at the back, every car facing the door. */
function planShowroom(record: BuildingRecord, width: number, depth: number): Pick<BuildingPlan, 'showroom' | 'bay' | 'display'> {
  const half = width / 2 - SHELL_WALL;
  const random = createRandom(record.seed);
  const rect = { s0: -half, s1: half, v0: SHELL_WALL, v1: depth - SHELL_WALL };
  const radius = Math.min(DISPLAY_RADIUS, (half - 0.15 - DISPLAY_LANE) / 2);
  const display = { s: DISPLAY_LANE + radius, v: SHELL_WALL + 0.8 + radius, radius };
  const slots: SlotPlan[] = [];
  const rows = along(SHELL_WALL + 1.2 + SHOWROOM_ROW / 2, depth - SHELL_WALL - SHOWROOM_ROW / 2, SHOWROOM_ROW);
  for (let s = SHOWROOM_LANE + 0.4 + CAR_HALF_WIDTH; s + CAR_HALF_WIDTH <= half - 0.2; s += SHOWROOM_COLUMN) {
    for (const v of rows) {
      for (const side of [-1, 1]) {
        const clear = side < 0 || s + CAR_HALF_WIDTH < display.s - radius || v - SHOWROOM_ROW / 2 > display.v + radius;
        if (clear) slots.push({ s: side * s, v, y: 0, heading: Math.PI, room: SHOWROOM_ROW - 0.6 });
      }
    }
  }
  const last = rows[rows.length - 1];
  if (last !== undefined) {
    const spare = depth - SHELL_WALL - (last + SHOWROOM_ROW / 2);
    for (const slot of slots) if (slot.v === last) slot.room = (slot.room ?? 0) + spare;
  }
  const showroom: StoreFrontPlan = {
    id: `${record.id}/0/0`,
    kind: 'car',
    name: pick(random, STORE_BRANDS.car),
    floor: 0,
    rect,
    facing: 1,
    slots,
    counter: { s: -half + 1.2, v: SHELL_WALL + 1.3 },
  };
  return { showroom, bay: { s: 0, v: depth - SHELL_WALL - 3.6, heading: Math.PI }, display };
}

export function planBuilding(record: BuildingRecord): BuildingPlan {
  const frame = frameOf(record.building);
  const random = createRandom(record.seed ^ 0x5a17);
  if (record.role === 'carStore') {
    const { showroom, bay, display } = planShowroom(record, frame.width, frame.depth);
    return { record, frame, name: showroom?.name ?? 'Motors', door: { width: 5.6, height: 3.6 }, floors: [], showroom, bay, display };
  }
  const floors = Array.from({ length: record.floors }, (_, floor) => planFloor(record, floor, frame.width, frame.depth, frame.base));
  const name = record.role === 'pizza' ? STORE_KIND_NAMES.pizza : (floors[0]?.hall ? floors[0].stores[0]?.name : undefined) ?? pick(random, BUILDING_NAMES);
  const door = record.role === 'mechanic' ? { width: 5.6, height: 3.6 } : { width: 2.2, height: 2.8 };
  return { record, frame, name, door, floors, showroom: null, bay: null, display: null };
}
