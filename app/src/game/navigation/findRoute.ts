import type { GroundPoint } from './GroundPoint.js';
import type { RoadGraph } from './RoadGraph.js';
import { nearestOnRoad } from './roads.js';
import type { Route } from './Route.js';

/** Metres a turn costs, so of two equal routes the one with fewer turns wins; turning back costs more. */
const TURN_COST = 14;
const U_TURN_COST = 60;
const DIRECTIONS = 4;

function heading(from: GroundPoint, to: GroundPoint): number {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  if (Math.abs(dx) >= Math.abs(dz)) return dx >= 0 ? 0 : 2;
  return dz >= 0 ? 1 : 3;
}

function turnCost(from: number, to: number): number {
  if (from === to) return 0;
  return (from + 2) % DIRECTIONS === to ? U_TURN_COST : TURN_COST;
}

/** Drops points in the middle of a straight run, so a route keeps only where it starts, turns and ends. */
function corners(points: GroundPoint[]): GroundPoint[] {
  const kept: GroundPoint[] = [];
  for (const point of points) {
    const last = kept[kept.length - 1];
    if (last && Math.hypot(point.x - last.x, point.z - last.z) < 0.01) continue;
    const before = kept[kept.length - 2];
    if (before && last && heading(before, last) === heading(last, point)) kept[kept.length - 1] = point;
    else kept.push(point);
  }
  return kept;
}

/** The shortest drive along open roads from one spot to another, with a leg on and off the road at each end. */
export function findRoute(graph: RoadGraph, from: GroundPoint, to: GroundPoint): Route | null {
  const start = nearestOnRoad(graph, from.x, from.z);
  const end = nearestOnRoad(graph, to.x, to.z);
  if (!start || !end) return null;
  const startEdge = graph.edges[start.edge];
  const endEdge = graph.edges[end.edge];
  if (!startEdge || !endEdge) return null;
  const onRoadStart: GroundPoint = { x: start.x, z: start.z };
  const onRoadEnd: GroundPoint = { x: end.x, z: end.z };

  let road: GroundPoint[] | null = null;
  if (start.edge === end.edge) road = [onRoadStart, onRoadEnd];
  else {
    const states = graph.nodes.length * DIRECTIONS;
    const cost = new Float64Array(states).fill(Infinity);
    const previous = new Int32Array(states).fill(-1);
    const done = new Uint8Array(states);
    const seed = (node: number, along: number) => {
      const point = graph.nodes[node];
      if (!point) return;
      const state = node * DIRECTIONS + heading(onRoadStart, point);
      if (along < (cost[state] ?? Infinity)) cost[state] = along;
    };
    seed(startEdge.a, start.t * startEdge.length);
    seed(startEdge.b, (1 - start.t) * startEdge.length);
    for (;;) {
      let current = -1;
      for (let state = 0; state < states; state++) {
        if (!done[state] && (cost[state] ?? Infinity) < (current < 0 ? Infinity : (cost[current] ?? Infinity))) current = state;
      }
      if (current < 0) break;
      done[current] = 1;
      const node = Math.floor(current / DIRECTIONS);
      const arrived = current % DIRECTIONS;
      const here = graph.nodes[node];
      if (!here) continue;
      for (const index of graph.links[node] ?? []) {
        const edge = graph.edges[index];
        if (!edge) continue;
        const next = edge.a === node ? edge.b : edge.a;
        const there = graph.nodes[next];
        if (!there) continue;
        const direction = heading(here, there);
        const state = next * DIRECTIONS + direction;
        const total = (cost[current] ?? Infinity) + edge.length + turnCost(arrived, direction);
        if (total < (cost[state] ?? Infinity)) {
          cost[state] = total;
          previous[state] = current;
        }
      }
    }
    let best = -1;
    let bestCost = Infinity;
    for (const [node, along] of [
      [endEdge.a, end.t * endEdge.length],
      [endEdge.b, (1 - end.t) * endEdge.length],
    ] as const) {
      const point = graph.nodes[node];
      if (!point) continue;
      const leave = heading(point, onRoadEnd);
      for (let direction = 0; direction < DIRECTIONS; direction++) {
        const state = node * DIRECTIONS + direction;
        const total = (cost[state] ?? Infinity) + along + (along > 0.5 ? turnCost(direction, leave) : 0);
        if (total < bestCost) {
          bestCost = total;
          best = state;
        }
      }
    }
    if (best < 0) return null;
    const path: GroundPoint[] = [];
    for (let state = best; state >= 0; state = previous[state] ?? -1) {
      const point = graph.nodes[Math.floor(state / DIRECTIONS)];
      if (point) path.unshift(point);
    }
    road = [onRoadStart, ...path, onRoadEnd];
  }

  const along = corners(road);
  const points = [{ x: from.x, z: from.z }, ...along, { x: to.x, z: to.z }];
  let length = 0;
  for (let n = 1; n < points.length; n++) {
    const a = points[n - 1];
    const b = points[n];
    if (a && b) length += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return { points, roadStart: 1, roadEnd: points.length - 2, length };
}
