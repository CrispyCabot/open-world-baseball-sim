import type { Area } from '../Area.js';
import { ROAD_INDICES, inBallparkLot, roadCenter } from '../layout.js';
import type { GroundPoint } from './GroundPoint.js';
import type { RoadEdge } from './RoadEdge.js';
import type { RoadGraph } from './RoadGraph.js';
import type { RoadPosition } from './RoadPosition.js';

const SAMPLES = [0.15, 0.3, 0.5, 0.7, 0.85];

function inside(area: Area, x: number, z: number): boolean {
  return x > area.x0 && x < area.x1 && z > area.z0 && z < area.z1;
}

/** Every intersection of the road grid, joined by the roads that are still open: none through the ballpark or the blocked areas. */
export function buildRoadGraph(blocked: readonly Area[] = []): RoadGraph {
  const count = ROAD_INDICES.length;
  const nodes: GroundPoint[] = [];
  for (const j of ROAD_INDICES) for (const i of ROAD_INDICES) nodes.push({ x: roadCenter(i), z: roadCenter(j) });
  const open = (x: number, z: number) => !inBallparkLot(x, z) && !blocked.some((area) => inside(area, x, z));
  const edges: RoadEdge[] = [];
  const links: number[][] = nodes.map(() => []);
  const join = (a: number, b: number) => {
    const from = nodes[a];
    const to = nodes[b];
    if (!from || !to) return;
    const clear = SAMPLES.every((t) => open(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t));
    if (!clear) return;
    links[a]?.push(edges.length);
    links[b]?.push(edges.length);
    edges.push({ a, b, length: Math.hypot(to.x - from.x, to.z - from.z) });
  };
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      const node = row * count + column;
      if (column + 1 < count) join(node, node + 1);
      if (row + 1 < count) join(node, node + count);
    }
  }
  return { nodes, edges, links };
}

/** The closest point to (x, z) on any open road, or null when the graph has no roads. */
export function nearestOnRoad(graph: RoadGraph, x: number, z: number): RoadPosition | null {
  let best: RoadPosition | null = null;
  graph.edges.forEach((edge, index) => {
    const a = graph.nodes[edge.a];
    const b = graph.nodes[edge.b];
    if (!a || !b) return;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    const px = a.x + dx * t;
    const pz = a.z + dz * t;
    const distance = Math.hypot(x - px, z - pz);
    if (!best || distance < best.distance) best = { edge: index, t, x: px, z: pz, distance };
  });
  return best;
}
