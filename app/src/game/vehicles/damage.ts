export const MAX_DAMAGE = 100;
export const SMOKE_AT = 35;
export const HEAVY_SMOKE_AT = 65;
export const FIRE_AT = 100;
/** The change in speed, in m/s, an impact has to cause before it does any harm. */
export const HARMLESS_DV = 2;

const REFERENCE_MASS = 1500;

/** Heavier vehicles shrug off the same jolt better. */
export function impactDamage(dv: number, mass: number): number {
  const over = dv - HARMLESS_DV;
  return over > 0 ? (0.2 * over * over) / Math.pow(mass / REFERENCE_MASS, 0.35) : 0;
}

export function dentDepth(dv: number, mass: number): number {
  const give = Math.min(1.1, Math.max(0.45, Math.pow(REFERENCE_MASS / mass, 0.25)));
  return Math.min(0.6, 0.06 * Math.max(0, dv - 1)) * give;
}

export function dentRadius(dv: number): number {
  return Math.min(1.9, 0.7 + 0.06 * dv);
}

/** 0 while the vehicle drives like new, up to 1 when it is about to burn. */
export function wear(damage: number): number {
  return Math.min(1, Math.max(0, (damage - 25) / 75));
}
