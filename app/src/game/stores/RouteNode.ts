/** A spot on a store manager's walk in the building's frame, the spots it walks straight to from here, and what it looks at when it stops. */
export interface RouteNode {
  s: number;
  v: number;
  links: number[];
  look: { s: number; v: number } | null;
  /** Typical seconds spent here looking at the shelf or the counter; 0 walks straight on. */
  pause: number;
}
