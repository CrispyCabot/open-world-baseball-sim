import type { BuildingPlan } from '../buildings/BuildingPlan.js';
import type { StoreFrontPlan } from '../buildings/StoreFrontPlan.js';
import { ISLAND_HALF, islandSpots } from './dressStore.js';
import type { RouteNode } from './RouteNode.js';

const STEP = 2.6;
const WALL_SHELF = 0.4;
const COUNTER_PAUSE = 5;
const SHELF_PAUSE = 2.2;
/** Behind the counter's far side, clear of it and of the display islands. */
const COUNTER_GAP = 0.8;
const BACK_GAP = 1.1;
/** The mechanic's side lanes stay clear of the tool chests along the right-hand wall. */
const GARAGE_SIDE = 1.3;
const GARAGE_CHESTS = 3.7;
const SHOWROOM_LANE_END = 3.2;
const SHOWROOM_STEP = 3;

/**
 * Lanes a store's manager can walk without meeting a shelf, island, counter or parked car: the open floor round the
 * shop's islands, the mechanic's side walls and back, or the dealership's center lane. start is the spot by the counter.
 */
export function managerRoute(plan: BuildingPlan, floor: number, store: StoreFrontPlan): { nodes: RouteNode[]; start: number } {
  const nodes: RouteNode[] = [];
  const add = (s: number, v: number, look: RouteNode['look'] = null, pause = look ? SHELF_PAUSE : 0): number => nodes.push({ s, v, links: [], look, pause }) - 1;
  const link = (a: number, b: number) => {
    nodes[a]?.links.push(b);
    nodes[b]?.links.push(a);
  };
  const chain = (list: readonly number[]) => {
    for (let n = 1; n < list.length; n++) link(list[n - 1] ?? 0, list[n] ?? 0);
  };
  const atCounter = (node: number, look: RouteNode['look']) => {
    const spot = nodes[node];
    if (spot) Object.assign(spot, { look, pause: COUNTER_PAUSE });
    return node;
  };
  const column = (s: number, from: number, to: number, wall: number | null): number[] => {
    const steps = Math.max(0, Math.round((to - from) / STEP));
    if (steps === 0) return [add(s, from, wall === null ? null : { s: wall, v: from })];
    return Array.from({ length: steps + 1 }, (_, n) => {
      const v = from + ((to - from) * n) / steps;
      return add(s, v, wall === null ? null : { s: wall, v });
    });
  };
  const { rect, counter } = store;
  const half = (rect.s1 - rect.s0) / 2;

  if (plan.showroom === store) {
    const behind = (rect.v0 + counter.v - 0.35) / 2;
    const start = add(counter.s, behind, { s: counter.s, v: counter.v + 2 }, COUNTER_PAUSE);
    const lane = [start, add(0, behind)];
    const end = (plan.bay?.v ?? rect.v1) - SHOWROOM_LANE_END;
    for (let v = SHOWROOM_STEP, side = 1; v <= end; v += SHOWROOM_STEP, side = -side) lane.push(add(0, v, { s: side * SHOWROOM_STEP, v }));
    chain(lane);
    return { nodes, start };
  }

  const layout = plan.floors[floor];
  if (!layout) return { nodes: [{ s: counter.s, v: counter.v + COUNTER_GAP, links: [], look: counter, pause: COUNTER_PAUSE }], start: 0 };
  const front = counter.v + COUNTER_GAP;
  const back = layout.elevator.v0 - BACK_GAP;

  if (layout.hall === 'mechanic') {
    const side = half - GARAGE_SIDE;
    const left = column(-side, front, back, -half);
    const right = column(side, Math.min(back, rect.v0 + GARAGE_CHESTS), back, half);
    chain(left);
    chain(right);
    link(left[left.length - 1] ?? 0, right[right.length - 1] ?? 0);
    return { nodes, start: atCounter(left[0] ?? 0, counter) };
  }

  const islands = islandSpots(layout, store);
  const wall = half - WALL_SHELF;
  const sides = islands.length ? islands.map(({ s }) => Math.sign(s) * ((Math.abs(s) + ISLAND_HALF + wall) / 2)) : half > 2.4 ? [-(half - 1.1), half - 1.1] : [];
  const deep = back - front > 1.2;
  const columns = [...sides, 0].sort((a, b) => a - b).map((s) => {
    const list = deep ? column(s, front, back, s === 0 ? null : Math.sign(s) * half) : [add(s, front)];
    chain(list);
    return { s, list };
  });
  const frontLane = columns.map(({ s, list }) => ({ s, node: list[0] ?? 0 }));
  const near = frontLane.find(({ s }) => Math.abs(s - counter.s) < COUNTER_GAP);
  const start = near ? atCounter(near.node, counter) : add(counter.s, front, counter, COUNTER_PAUSE);
  if (!near) frontLane.push({ s: counter.s, node: start });
  chain(frontLane.sort((a, b) => a.s - b.s).map(({ node }) => node));
  if (deep) chain(columns.map(({ list }) => list[list.length - 1] ?? 0));
  return { nodes, start };
}
