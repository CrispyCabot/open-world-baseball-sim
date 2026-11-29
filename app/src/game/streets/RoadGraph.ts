import * as THREE from 'three';
import type { Area } from '../Area.js';
import type { CityBuilding } from '../CityBuilding.js';
import { BALLPARK_LOT, LANE_OFFSET, ROAD_INDICES, roadCenter } from '../layout.js';
import { TIER_EXPANSIONS } from '../plots/plots.js';
import type { CurbStop } from './CurbStop.js';
import type { RoadNode } from './RoadNode.js';

const FIRST = ROAD_INDICES[0] ?? 0;
const LAST = ROAD_INDICES[ROAD_INDICES.length - 1] ?? 0;
const CORNER_CLEARANCE = 11;

function within(area: Area, x: number, z: number): boolean {
  return x > area.x0 + 0.5 && x < area.x1 - 0.5 && z > area.z0 + 0.5 && z < area.z1 - 0.5;
}

/** The right of travelling along (dx, dz). */
function right(dx: number, dz: number): THREE.Vector2 {
  return new THREE.Vector2(-dz, dx);
}

/**
 * The street grid as a graph of intersections, leaving out any street the ballpark covers or may grow over
 * (read from the plot definitions when built), with breadth-first routes and lane-following waypoints.
 */
export class RoadGraph {
  private readonly nodes = new Map<string, RoadNode>();
  private readonly blocked: Area[];

  constructor() {
    this.blocked = [BALLPARK_LOT, ...Object.values(TIER_EXPANSIONS).flatMap((grown) => grown.areas)];
    for (const a of ROAD_INDICES) for (const b of ROAD_INDICES) this.nodes.set(`${a},${b}`, { a, b, x: roadCenter(a), z: roadCenter(b) });
  }

  node(a: number, b: number): RoadNode | undefined {
    return this.nodes.get(`${a},${b}`);
  }

  private open(p: RoadNode, q: RoadNode): boolean {
    const mx = (p.x + q.x) / 2;
    const mz = (p.z + q.z) / 2;
    return !this.blocked.some((area) => within(area, mx, mz) || within(area, p.x, p.z) || within(area, q.x, q.z));
  }

  neighbours(node: RoadNode): RoadNode[] {
    const steps = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const;
    return steps.flatMap(([da, db]) => {
      const next = this.node(node.a + da, node.b + db);
      return next && this.open(node, next) ? [next] : [];
    });
  }

  /** Shortest list of intersections from one to another, never using the banned street (either way); null when cut off. */
  route(start: RoadNode, goal: RoadNode, ban: [RoadNode, RoadNode] | null = null): RoadNode[] | null {
    const banned = (p: RoadNode, q: RoadNode) => !!ban && ((p === ban[0] && q === ban[1]) || (p === ban[1] && q === ban[0]));
    const previous = new Map<RoadNode, RoadNode | null>([[start, null]]);
    const queue = [start];
    while (queue.length) {
      const node = queue.shift();
      if (!node) break;
      if (node === goal) break;
      for (const next of this.neighbours(node)) {
        if (previous.has(next) || banned(node, next)) continue;
        previous.set(next, node);
        queue.push(next);
      }
    }
    if (!previous.has(goal)) return null;
    const path: RoadNode[] = [];
    for (let node: RoadNode | null | undefined = goal; node; node = previous.get(node)) path.unshift(node);
    return path;
  }

  /** Intersections on the city's edge, for traffic that comes in from or leaves off the map. */
  edges(): RoadNode[] {
    return [...this.nodes.values()].filter((node) => (node.a === FIRST || node.a === LAST || node.b === FIRST || node.b === LAST) && this.neighbours(node).length > 0);
  }

  /** Straight out from an edge intersection, off the map. */
  outward(node: RoadNode, distance: number): THREE.Vector2 {
    const dx = node.a === FIRST ? -1 : node.a === LAST ? 1 : 0;
    const dz = dx !== 0 ? 0 : node.b === FIRST ? -1 : 1;
    return new THREE.Vector2(node.x + dx * distance, node.z + dz * distance);
  }

  /** The lane stop in front of a building's door, driving with the building on the right. */
  curb(building: CityBuilding): CurbStop | null {
    const { i, j } = building.block;
    if (building.door.side !== 'north' && building.door.side !== 'south') return null;
    const north = building.door.side === 'north';
    const road = north ? j : j + 1;
    const from = this.node(north ? i : i + 1, road);
    const to = this.node(north ? i + 1 : i, road);
    if (!from || !to) return null;
    const lo = Math.min(from.x, to.x) + CORNER_CLEARANCE;
    const hi = Math.max(from.x, to.x) - CORNER_CLEARANCE;
    const x = THREE.MathUtils.clamp(building.door.x, lo, hi);
    return { from, to, x, z: roadCenter(road) + (north ? LANE_OFFSET : -LANE_OFFSET), heading: north ? Math.PI / 2 : -Math.PI / 2 };
  }

  /** Waypoints along the right-hand lane through a list of intersections, turning on the corner where both lanes meet. */
  lane(path: readonly RoadNode[]): THREE.Vector2[] {
    const points: THREE.Vector2[] = [];
    path.forEach((node, index) => {
      const before = path[index - 1];
      const after = path[index + 1];
      const into = before ? new THREE.Vector2(node.x - before.x, node.z - before.z).normalize() : null;
      const out = after ? new THREE.Vector2(after.x - node.x, after.z - node.z).normalize() : null;
      const r1 = into ? right(into.x, into.y) : null;
      const r2 = out ? right(out.x, out.y) : null;
      const offset = new THREE.Vector2();
      if (r1 && r2 && Math.abs(into?.dot(out ?? into) ?? 1) < 0.5) offset.copy(r1).add(r2);
      else offset.copy(r1 ?? r2 ?? offset);
      points.push(new THREE.Vector2(node.x, node.z).addScaledVector(offset, LANE_OFFSET));
    });
    return points;
  }

  /** How many corners a path turns. */
  turns(path: readonly RoadNode[]): number {
    let count = 0;
    for (let n = 1; n < path.length - 1; n++) {
      const [a, b, c] = [path[n - 1], path[n], path[n + 1]];
      if (a && b && c && (a.a === b.a) !== (b.a === c.a)) count++;
    }
    return count;
  }
}
