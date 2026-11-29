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

/** Wall slots on the room's back wall and both side walls, two rows high. */
function wallSlots(rect: LocalRect, facing: 1 | -1): SlotPlan[] {
  const back = facing > 0 ? rect.s0 : rect.s1;
  const front = facing > 0 ? rect.s1 : rect.s0;
  const slots: SlotPlan[] = [];
  for (const y of ROWS) {
    for (const v of along(rect.v0 + 0.6, rect.v1 - 0.6, SLOT_SPACING)) slots.push({ s: back + facing * 0.22, v, y, heading: facing * (Math.PI / 2) });
    const near = back + facing * 0.9;
    const far = front - facing * 1.3;
    for (const s of along(Math.min(near, far), Math.max(near, far), SLOT_SPACING)) {
      slots.push({ s, v: rect.v0 + PARTITION / 2 + 0.22, y, heading: 0 });
      slots.push({ s, v: rect.v1 - PARTITION / 2 - 0.22, y, heading: Math.PI });
    }
  }
  return slots.slice(0, MAX_SLOTS);
}

function storeFront(id: string, kind: StoreKind, floor: number, rect: LocalRect, facing: 1 | -1, random: Random): StoreFrontPlan {
  const front = facing > 0 ? rect.s1 : rect.s0;
  const name = kind === 'pizza' ? STORE_KIND_NAMES.pizza : pick(random, STORE_BRANDS[kind]);
  return { id, kind, name, floor, rect, facing, slots: kind === 'barber' ? [] : wallSlots(rect, facing), counter: { s: front - facing * 1.05, v: rect.v0 + 1 } };
}

/** Slots on both side walls and the back wall either side of the elevator, for a room that fills the whole floor. */
function garageSlots(half: number, depth: number, elevator: LocalRect): SlotPlan[] {
  const slots: SlotPlan[] = [];
  for (const y of ROWS) {
    for (const v of along(SHELL_WALL + 2.5, depth - SHELL_WALL - 0.8, SLOT_SPACING * 1.2)) {
      slots.push({ s: -half + 0.22, v, y, heading: Math.PI / 2 });
      slots.push({ s: half - 0.22, v, y, heading: -Math.PI / 2 });
    }
    for (const [from, to] of [
      [-half + 1, elevator.s0 - 0.5],
      [elevator.s1 + 0.5, half - 1],
    ] as const) {
      for (const s of along(from, to, SLOT_SPACING * 1.2)) slots.push({ s, v: depth - SHELL_WALL - 0.22, y, heading: Math.PI });
    }
  }
  return slots.slice(0, MAX_SLOTS);
}

function corridorOf(width: number): { s0: number; s1: number } {
  const half = width / 2 - SHELL_WALL;
  return half * 2 >= 9.6 ? { s0: -CORRIDOR / 2, s1: CORRIDOR / 2 } : { s0: -half, s1: -half + SINGLE_CORRIDOR };
}

function elevatorOf(corridor: { s0: number; s1: number }, depth: number): LocalRect {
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
    slots: garage ? garageSlots(half, depth, elevator) : [],
    counter: { s: -half + 1.1, v: SHELL_WALL + 1.4 },
  };
  const centre = (corridor.s0 + corridor.s1) / 2;
  const bayS = Math.abs(centre) < 1 ? 0 : besideElevator(half);
  return {
    floor: 0,
    y: base,
    corridor,
    elevator,
    call: { s: centre, v: elevator.v0 - 0.9 },
    stores: [store],
    blanks: [],
    hall: kind,
    garage: garage ? { s: bayS, v: Math.min(depth / 2, elevator.v0 - 3.4), heading: Math.PI } : null,
  };
}

/** With the elevator against one side, the bay sits in the middle of what is left. */
function besideElevator(half: number): number {
  return (-half + SINGLE_CORRIDOR + half) / 2;
}

function planFloor(record: BuildingRecord, floor: number, width: number, depth: number, base: number): FloorPlan {
  const role = record.role;
  if ((role === 'mechanic' || role === 'gym' || role === 'cages') && floor === 0) return planHall(record, role, width, depth, base);
  const random = createRandom(record.seed ^ hashString(`floor:${floor}`));
  const half = width / 2 - SHELL_WALL;
  const double = half * 2 >= 9.6;
  const corridor = corridorOf(width);
  const columns: { s0: number; s1: number; facing: 1 | -1 }[] = double
    ? [
        { s0: -half, s1: corridor.s0, facing: 1 },
        { s0: corridor.s1, s1: half, facing: -1 },
      ]
    : [{ s0: corridor.s1, s1: half, facing: -1 }];
  const start = SHELL_WALL + LOBBY;
  const end = depth - SHELL_WALL;
  const count = Math.max(1, Math.floor((end - start) / STORE_MIN));
  const length = (end - start) / count;
  const cells = columns.flatMap((column) =>
    Array.from({ length: count }, (_, n) => ({ rect: { s0: column.s0, s1: column.s1, v0: start + n * length, v1: start + (n + 1) * length }, facing: column.facing })),
  );
  const pizzaHere = record.role === 'pizza' && floor === 0;
  const wanted = 1 + Math.floor(random() * cells.length);
  const order = shuffle(random, cells.map((_, index) => index));
  if (pizzaHere) order.unshift(...order.splice(order.indexOf(0), 1));
  const chosen = new Set(order.slice(0, wanted));
  const stores: StoreFrontPlan[] = [];
  const blanks: FloorPlan['blanks'] = [];
  cells.forEach((cell, index) => {
    if (!chosen.has(index)) {
      blanks.push(cell);
      return;
    }
    const kind = pizzaHere && index === 0 ? 'pizza' : weightedKind(random);
    stores.push(storeFront(`${record.id}/${floor}/${index}`, kind, floor, cell.rect, cell.facing, random));
  });
  const elevator = elevatorOf(corridor, depth);
  return {
    floor,
    y: base + floor * INTERIOR_FLOOR,
    corridor,
    elevator,
    call: { s: (corridor.s0 + corridor.s1) / 2, v: elevator.v0 - 0.9 },
    stores,
    blanks,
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
