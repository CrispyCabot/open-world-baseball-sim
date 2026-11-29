import type * as THREE from 'three';

/** One runner in a play, from the batter (base 0) to a runner on third (base 3). */
export interface RunnerState {
  /** Metres a second round the bases, from the runner's Speed stat; for a free runner, their sprint. */
  speed: number;
  /** The base they started the play on, which also names them. */
  base: number;
  /** Metres run round the bases from home; for a free runner, how far along the leg they are on. */
  along: number;
  /** Where they are running to, in the same metres; set by their controller, or read off a free runner's movement. */
  goal: number;
  /** Where they stand on the ground, in field space. */
  position: THREE.Vector3;
  /** Moved by the player's own walking and sprinting, anywhere, rather than along the base paths. */
  free: boolean;
  /** Play clock from which they may run. */
  startAt: number;
  /** True while they have to reach the next base because the runners behind them need theirs. */
  forced: boolean;
  /** True after a catch on the fly until they are back on the base they started on. */
  mustReturn: boolean;
  out: boolean;
  scored: boolean;
  /** The highest base they have touched; while a free runner must return, the next bag back they still have to touch. */
  touched: number;
  /** True while they are safe on a bag of their own (or, as the batter, past first after running through it). */
  onBag: boolean;
  /** A free batter past first after running through it, who cannot be tagged until they make for second. */
  overrun: boolean;
  /** Where a free runner stood when a fielder with the ball came at them, which with laneBag sets their baseline. */
  lane: THREE.Vector3 | null;
  laneBag: number;
}
