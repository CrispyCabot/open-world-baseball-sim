/** How the walk-in dugouts are dressed at a stadium tier, from a fenced bench up to a lit stadium dugout. */
export interface DugoutStyle {
  /** Chain-link panels on posts, or solid block walls. */
  walls: 'chainLink' | 'block';
  /** A thin sheet on posts, a flat roof with a fascia, or a sloped canopy that reaches out over the front. */
  roof: 'sheet' | 'flat' | 'canopy';
  /** What closes the middle half of the front: chain-link, a pipe rail, a padded rail over a kick wall, or a glass shield. */
  rail: 'chainLink' | 'pipe' | 'padded' | 'glass';
  bench: 'plank' | 'metal' | 'padded' | 'pods';
  /** A low step in front of each open quarter, with a painted edge on the floor. */
  steps: boolean;
  /** A shelf of helmet cubbies over the bench. */
  cubbies: boolean;
  /** Bats standing in the rack beside the one that can be picked up. */
  spareBats: number;
  /** HOME and VISITORS over the front: none, painted, lit from inside, or a hologram. */
  sign: 'none' | 'painted' | 'lit' | 'hologram';
  cooler: boolean;
  /** Rail pads, cushions and helmets. */
  pad: string;
}
