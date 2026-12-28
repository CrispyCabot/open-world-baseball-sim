import type { GroundPoint } from '../navigation/GroundPoint.js';
import type { RoadGraph } from '../navigation/RoadGraph.js';
import { pick, type Random } from '../random.js';
import type { RacePose } from './RacePose.js';
import type { RaceTrack } from './RaceTrack.js';
import { RACE } from './tuning.js';

const ATTEMPTS = 40;

function neighbours(graph: RoadGraph, node: number): number[] {
  return (graph.links[node] ?? []).flatMap((index) => {
    const edge = graph.edges[index];
    return edge ? [edge.a === node ? edge.b : edge.a] : [];
  });
}

function point(graph: RoadGraph, node: number): GroundPoint {
  const found = graph.nodes[node];
  if (!found) throw new Error(`No road crossing ${node}`);
  return found;
}

function heading(from: GroundPoint, to: GroundPoint): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

function turns(a: GroundPoint, b: GroundPoint, c: GroundPoint): boolean {
  return Math.abs(Math.sin(heading(b, c) - heading(a, b))) > 0.5;
}

/** A course that never crosses itself: it carries straight on or turns at random at each crossing until it is long enough. */
function walk(graph: RoadGraph, random: Random): number[] | null {
  const roads = RACE.minRoads + Math.floor(random() * (RACE.maxRoads - RACE.minRoads + 1));
  const start = Math.floor(random() * graph.nodes.length);
  const first = neighbours(graph, start);
  if (!first.length) return null;
  const path = [start, pick(random, first)];
  while (path.length - 1 < roads) {
    const here = path[path.length - 1] ?? start;
    const before = path[path.length - 2] ?? start;
    const options = neighbours(graph, here).filter((node) => !path.includes(node));
    if (!options.length) break;
    const from = point(graph, before);
    const at = point(graph, here);
    const straight = options.find((node) => !turns(from, at, point(graph, node)));
    const sideways = options.filter((node) => node !== straight);
    const carryOn = straight !== undefined && (!sideways.length || random() >= RACE.turnChance);
    path.push(carryOn ? straight : pick(random, sideways));
  }
  return path.length - 1 >= RACE.minRoads ? path : null;
}

/** The grid two by two on the first road, the player's slot first, at the front on the left. */
function grid(from: GroundPoint, to: GroundPoint, cars: number): RacePose[] {
  const facing = heading(from, to);
  const fx = Math.sin(facing);
  const fz = Math.cos(facing);
  return Array.from({ length: cars }, (_, slot) => {
    const along = RACE.gridFront - Math.floor(slot / 2) * RACE.gridRow;
    const side = slot % 2 === 0 ? RACE.gridSide : -RACE.gridSide;
    return { x: from.x + fx * along + fz * side, z: from.z + fz * along - fx * side, heading: facing };
  });
}

/**
 * A random course over the open roads with a checkpoint at every turn and every few crossings, finishing at a crossing
 * with a straight road beyond it for the cars to slow down on; null if no course fits.
 */
export function raceTrack(graph: RoadGraph, random: Random, cars: number): RaceTrack | null {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const nodes = walk(graph, random);
    const end = nodes?.[nodes.length - 1];
    const beforeEnd = nodes?.[nodes.length - 2];
    if (!nodes || end === undefined || beforeEnd === undefined) continue;
    const runoff = neighbours(graph, end).find((node) => !nodes.includes(node) && !turns(point(graph, beforeEnd), point(graph, end), point(graph, node)));
    if (runoff === undefined) continue;
    const path = [...nodes, runoff].map((node) => point(graph, node));
    const finish = path.length - 2;
    const checkpoints: GroundPoint[] = [];
    let last = 0;
    for (let n = 1; n <= finish; n++) {
      const a = path[n - 1];
      const b = path[n];
      const c = path[n + 1];
      if (!a || !b) continue;
      if (!c || n === finish || n - last >= RACE.checkpointGap || turns(a, b, c)) {
        checkpoints.push(b);
        last = n;
      }
    }
    const [start, next] = path;
    if (!start || !next) continue;
    let length = -RACE.gridFront;
    for (let n = 1; n <= finish; n++) {
      const a = path[n - 1];
      const b = path[n];
      if (a && b) length += Math.hypot(b.x - a.x, b.z - a.z);
    }
    return { path, checkpoints, grid: grid(start, next, cars), length };
  }
  return null;
}
