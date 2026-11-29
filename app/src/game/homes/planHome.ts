import { homePrice, type HomeLocation } from '@owbs/shared';
import type { BuildingPlan } from '../buildings/BuildingPlan.js';
import type { BuildingRecord } from '../buildings/BuildingRecord.js';
import type { FloorPlan } from '../buildings/FloorPlan.js';
import { frameOf } from '../buildings/frame.js';
import { corridorOf, elevatorOf, INTERIOR_FLOOR, SHELL_WALL, SLAB } from '../buildings/planning.js';
import type { SlotPlan } from '../buildings/SlotPlan.js';
import { PARK_BLOCK, isCoreBlock } from '../layout.js';
import type { HomePlan } from './HomePlan.js';

export const SPOT_WIDTH = 2.5;
export const SPOT_LENGTH = 5.4;
const MAX_ACROSS = 3;
const DOOR_HEIGHT = 3;
/** Clear floor in front of the elevator, on both floors. */
const GARAGE_WALKWAY = 1.6;
const LIVING_WALKWAY = 1.3;
/** A living room under a low roof still gets this much between its floor and the top of the building. */
const LOW_HEADROOM = 3;
const ROOF = 0.3;
const STREETS = ['Elm Row', 'Maple Street', 'Diamond Lane', 'Bullpen Way', 'Dugout Road', 'Union Street', 'Harbour Lane', 'Clubhouse Court', 'Grand Avenue', 'Pine Street'];

function locationOf(record: BuildingRecord): HomeLocation {
  const { i, j } = record.building.block;
  if (!isCoreBlock(i, j)) return 'outer';
  return Math.max(Math.abs(i - PARK_BLOCK.i), Math.abs(j - PARK_BLOCK.j)) <= 1 ? 'nearPark' : 'core';
}

function floor(level: number, y: number, elevator: FloorPlan['elevator'], corridor: FloorPlan['corridor']): FloorPlan {
  return { floor: level, y, corridor, elevator, call: { s: (corridor.s0 + corridor.s1) / 2, v: elevator.v0 - 0.9 }, stores: [], hall: null, garage: null };
}

/** Every home is two floors whatever its height: a low building gets a short garage under a living room in its roof space. */
export function planHome(record: BuildingRecord): HomePlan {
  const frame = frameOf(record.building);
  const { width, depth, base, height } = frame;
  const half = width / 2 - SHELL_WALL;
  const corridor = corridorOf(width);
  const elevator = elevatorOf(corridor, depth);
  const living = base + Math.min(INTERIOR_FLOOR, height - LOW_HEADROOM);
  const top = base + height - ROOF - 0.02;
  const ceilings: [number, number] = [living - SLAB, Math.min(living + INTERIOR_FLOOR - SLAB, top)];
  const door = { width: Math.min(half * 2 - 0.6, MAX_ACROSS * SPOT_WIDTH + 0.4), height: Math.min(DOOR_HEIGHT, ceilings[0] - base - 0.15) };
  const street = STREETS[record.seed % STREETS.length] ?? 'Elm Row';
  const address = `${2 + (Math.floor(record.seed / STREETS.length) % 98)} ${street}`;
  const plan: BuildingPlan = {
    record,
    frame,
    name: address,
    door,
    floors: [floor(0, base, elevator, corridor), floor(1, living, elevator, corridor)],
    showroom: null,
    bay: null,
    display: null,
  };
  const garage = { s0: -half, s1: half, v0: SHELL_WALL, v1: elevator.v0 - GARAGE_WALKWAY };
  const across = Math.max(1, Math.floor(door.width / SPOT_WIDTH));
  const front = SHELL_WALL + 0.2;
  const rows = Math.max(1, Math.floor((garage.v1 - front) / SPOT_LENGTH));
  const spots: SlotPlan[] = [];
  for (let row = 0; row < rows; row++) {
    const lane = Array.from({ length: across }, (_, n) => (n - (across - 1) / 2) * SPOT_WIDTH).sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);
    for (const s of lane) spots.push({ s, v: front + SPOT_LENGTH * (row + 0.5), y: 0, heading: 0, room: SPOT_LENGTH });
  }
  const footprint = record.building.w * record.building.d;
  const location = locationOf(record);
  return {
    id: record.id,
    address,
    location,
    price: homePrice(footprint, location),
    plan,
    spots,
    garage,
    living: { s0: -half, s1: half, v0: SHELL_WALL, v1: elevator.v0 - LIVING_WALKWAY },
    ceilings,
    panel: { s: Math.min(door.width / 2 + 0.45, width / 2 - 0.2), v: -0.6 },
  };
}
