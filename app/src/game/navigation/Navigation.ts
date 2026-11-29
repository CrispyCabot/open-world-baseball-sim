import type { Area } from '../Area.js';
import type { Destination } from './Destination.js';
import { findRoute } from './findRoute.js';
import type { GroundPoint } from './GroundPoint.js';
import type { RoadGraph } from './RoadGraph.js';
import { buildRoadGraph } from './roads.js';
import type { Route } from './Route.js';
import type { RouteProgress } from './RouteProgress.js';

const STRAY = 16;
const REPLAN_GAP = 0.6;
const ARRIVE_ON_FOOT = 8;
const ARRIVE_DRIVING = 16;
const MOVE_STEP = 0.5;

function distance(a: GroundPoint, b: GroundPoint): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/**
 * Guides the player to one destination at a time along the road grid: plans the route, follows the player along it,
 * plans again when they stray and tells every onArrive listener when they get there, then clears itself.
 */
export class Navigation {
  destination: Destination | null = null;
  route: Route | null = null;
  readonly progress: RouteProgress = { ahead: [], roadFrom: 0, roadTo: 0, done: 0 };
  /** Bumps whenever the route or the part of it ahead changes, so whatever draws it knows to redraw. */
  revision = 0;
  private graph: RoadGraph;
  private readonly here: GroundPoint = { x: 0, z: 0 };
  private segment = 0;
  private sincePlan = 0;
  private readonly arrivals = new Set<(destination: Destination) => void>();

  constructor(blocked: readonly Area[] = []) {
    this.graph = buildRoadGraph(blocked);
  }

  /** Closes the roads inside these areas, such as the city blocks the ballpark has grown over. */
  setBlocked(blocked: readonly Area[]) {
    this.graph = buildRoadGraph(blocked);
    if (this.destination) this.plan();
  }

  /** Replaces any destination with this one and plans the route from where the player was last seen. */
  setDestination(destination: Destination) {
    this.destination = { ...destination };
    this.plan();
  }

  clear() {
    this.destination = null;
    this.route = null;
    this.progress.ahead = [];
    this.revision++;
  }

  /** Calls listener with the destination each time one is reached; returns a function that stops it. */
  onArrive(listener: (destination: Destination) => void): () => void {
    this.arrivals.add(listener);
    return () => this.arrivals.delete(listener);
  }

  /** Road metres still to go, with the legs on and off the road. */
  remaining(): number {
    const { ahead } = this.progress;
    let total = 0;
    for (let n = 1; n < ahead.length; n++) {
      const a = ahead[n - 1];
      const b = ahead[n];
      if (a && b) total += distance(a, b);
    }
    return total;
  }

  /** Call every frame with where the player (or what they drive) is. */
  update(x: number, z: number, driving: boolean, dt: number) {
    this.here.x = x;
    this.here.z = z;
    const destination = this.destination;
    if (!destination) return;
    const radius = destination.radius ?? (driving ? ARRIVE_DRIVING : ARRIVE_ON_FOOT);
    const roadEnd = this.route?.points[this.route.roadEnd];
    if (distance(this.here, destination) < radius || (!destination.exact && roadEnd && distance(this.here, roadEnd) < radius)) {
      this.clear();
      for (const listener of [...this.arrivals]) listener(destination);
      return;
    }
    this.sincePlan += dt;
    const route = this.route;
    if (!route) {
      if (this.sincePlan > REPLAN_GAP) this.plan();
      return;
    }
    const near = this.nearest(route.points);
    if (near.distance > STRAY && this.sincePlan > REPLAN_GAP) {
      this.plan();
      return;
    }
    const head = this.progress.ahead[0];
    if (near.segment === this.segment && head && distance(head, near.point) < MOVE_STEP) return;
    this.follow(route, near.segment, near.point);
  }

  private plan() {
    const destination = this.destination;
    this.sincePlan = 0;
    this.route = destination ? findRoute(this.graph, this.here, destination) : null;
    if (this.route) this.follow(this.route, 0, { ...this.here });
    else {
      this.progress.ahead = [];
      this.revision++;
    }
  }

  private follow(route: Route, segment: number, point: GroundPoint) {
    this.segment = segment;
    const last = route.points.length - 1;
    this.progress.ahead = [point, ...route.points.slice(segment + 1)];
    this.progress.roadFrom = segment >= route.roadStart ? 0 : route.roadStart - segment;
    this.progress.roadTo = Math.max(0, route.roadEnd - segment);
    if (segment >= last) this.progress.roadTo = 0;
    let done = 0;
    for (let n = 1; n <= segment; n++) {
      const a = route.points[n - 1];
      const b = route.points[n];
      if (a && b) done += distance(a, b);
    }
    const from = route.points[segment];
    this.progress.done = done + (from ? distance(from, point) : 0);
    this.revision++;
  }

  private nearest(points: readonly GroundPoint[]): { segment: number; point: GroundPoint; distance: number } {
    let best = { segment: 0, point: { x: this.here.x, z: this.here.z }, distance: Infinity };
    for (let n = 1; n < points.length; n++) {
      const a = points[n - 1];
      const b = points[n];
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const t = Math.min(1, Math.max(0, ((this.here.x - a.x) * dx + (this.here.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      const point = { x: a.x + dx * t, z: a.z + dz * t };
      const gap = distance(this.here, point);
      if (gap < best.distance - 0.01) best = { segment: n - 1, point, distance: gap };
    }
    return best;
  }
}
