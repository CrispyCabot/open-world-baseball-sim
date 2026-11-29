import type { GroundPoint } from './GroundPoint.js';
import type { RoadEdge } from './RoadEdge.js';

/** Intersections and the open roads between them; links[node] lists the edges that touch that node. */
export interface RoadGraph {
  nodes: GroundPoint[];
  edges: RoadEdge[];
  links: number[][];
}
