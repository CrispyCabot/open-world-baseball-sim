import type { RoadGraph } from '../navigation/RoadGraph.js';
import { nearestOnRoad } from '../navigation/roads.js';
import type { RoadAhead } from './RoadAhead.js';

/**
 * The intersections ahead of someone moving at (vx, vz) from (x, z): the straight-on path along the road grid for
 * `steps` crossings, and every side road off it. Standing still, both ends of the road they are on.
 */
export function roadsAhead(graph: RoadGraph, x: number, z: number, vx: number, vz: number, steps = 4): RoadAhead[] {
  const on = nearestOnRoad(graph, x, z);
  const edge = on ? graph.edges[on.edge] : undefined;
  const a = edge ? graph.nodes[edge.a] : undefined;
  const b = edge ? graph.nodes[edge.b] : undefined;
  if (!on || !edge || !a || !b) return [];
  const ahead: RoadAhead[] = [];
  const at = (node: number, distance: number, from: number, step: number) => {
    const point = graph.nodes[node];
    if (point) ahead.push({ node, x: point.x, z: point.z, distance, from, step });
  };
  if (Math.hypot(vx, vz) < 3) {
    at(edge.a, on.t * edge.length, edge.b, 0);
    at(edge.b, (1 - on.t) * edge.length, edge.a, 0);
    return ahead;
  }
  const forward = (b.x - a.x) * vx + (b.z - a.z) * vz >= 0;
  let previous = forward ? edge.a : edge.b;
  let node = forward ? edge.b : edge.a;
  let distance = forward ? (1 - on.t) * edge.length : on.t * edge.length;
  for (let step = 0; step < steps; step++) {
    at(node, distance, previous, step);
    const here = graph.nodes[node];
    const back = graph.nodes[previous];
    if (!here || !back) break;
    const dx = here.x - back.x;
    const dz = here.z - back.z;
    const length = Math.hypot(dx, dz) || 1;
    let next = -1;
    let nextLength = 0;
    let best = -Infinity;
    for (const index of graph.links[node] ?? []) {
      const road = graph.edges[index];
      if (!road) continue;
      const other = road.a === node ? road.b : road.a;
      const there = graph.nodes[other];
      if (other === previous || !there) continue;
      const straight = ((there.x - here.x) * dx + (there.z - here.z) * dz) / (length * road.length);
      if (straight > best) {
        if (next >= 0) at(next, distance + nextLength, node, -1);
        best = straight;
        next = other;
        nextLength = road.length;
      } else at(other, distance + road.length, node, -1);
    }
    if (next < 0) break;
    previous = node;
    node = next;
    distance += nextLength;
  }
  return ahead;
}
