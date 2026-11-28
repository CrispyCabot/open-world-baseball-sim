import * as THREE from 'three';

const lerp = THREE.MathUtils.lerp;

/**
 * The bat's dimensions, measured along it from the sweet spot (positive toward the tip). Easier pitching hands
 * the batter a bigger bat: the barrel's radius and the sweet zone grow by scale and the length by its square root.
 */
export class BatShape {
  readonly length: number;
  readonly tip: number;
  readonly hands: number;
  readonly knob: number;

  constructor(readonly scale = 1) {
    this.length = Math.sqrt(scale);
    this.tip = 0.16 * this.length;
    this.hands = -0.5 * this.length;
    this.knob = -0.7 * this.length;
  }

  radius(along: number): number {
    const u = along / this.length;
    const barrel = 0.033 * this.scale;
    if (u >= -0.04) return barrel;
    if (u >= -0.34) return lerp(0.014, barrel, (u + 0.34) / 0.3);
    return 0.014;
  }

  /**
   * Collision efficiency at a point along the bat: exit speed is q times the pitch speed plus (1 + q) times
   * the bat speed. The ball's restitution falls off away from the sweet spot and the bat's effective mass drops.
   */
  efficiency(along: number): number {
    const u = along / this.scale;
    const width = u > 0 ? 0.12 : 0.28;
    const restitution = 0.5 * Math.exp(-((u / width) ** 2));
    const massRatio = 0.22 + u * u;
    return (restitution - massRatio) / (1 + massRatio);
  }
}
