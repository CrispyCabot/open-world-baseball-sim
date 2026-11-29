import { DEFAULT_STAT, MAX_STAT, MIN_STAT } from '@owbs/shared';
import * as THREE from 'three';

/** How steeply a stat's effect climbs above the default: it gathers pace toward the top, where it gets silly. */
const RISE = 1.8;
/** Fielders' throws stop speeding up here, so a throw across the diamond stays catchable and aimable. */
const FIELD_THROW_CAP = 1.4;

/**
 * What a stat does, as a multiplier on the base tuning: `low` at MIN_STAT, exactly 1 at DEFAULT_STAT and `high`
 * at MAX_STAT. Below the default it falls in a straight line; above it climbs on a power curve. Every player,
 * bot or not, reads its stats through these.
 */
function curve(value: number, low: number, high: number): number {
  const v = THREE.MathUtils.clamp(value, MIN_STAT, MAX_STAT);
  if (v <= DEFAULT_STAT) return THREE.MathUtils.lerp(low, 1, (v - MIN_STAT) / (DEFAULT_STAT - MIN_STAT));
  return 1 + (high - 1) * ((v - DEFAULT_STAT) / (MAX_STAT - DEFAULT_STAT)) ** RISE;
}

/** Multiplies bat speed, so exit speed and distance: a perfect full swing carries about 375 ft at the default and 700 at the top. */
export function batSpeedFactor(strength: number): number {
  return curve(strength, 0.93, 1.88);
}

/** Multiplies the arm's release speed: a full-effort four-seamer is 92 mph at the default and about 150 at the top. */
export function throwSpeedFactor(strength: number): number {
  return curve(strength, 0.92, 1.635);
}

/** A fielder's throw: the arm's speed, capped so throws to the bases stay controllable (85 mph full at the default, 119 at most). */
export function fieldThrowFactor(strength: number): number {
  return Math.min(FIELD_THROW_CAP, throwSpeedFactor(strength));
}

/** Multiplies the bat's size on top of the batting difficulty's bat scale: twice as big at the top. */
export function batSizeFactor(contact: number): number {
  return curve(contact, 0.9, 2);
}

/** Multiplies how far a pitch strays from the aim, both the knock as the delivery starts and the scatter at release: a fifth at the top. */
export function pitchSpreadFactor(control: number): number {
  return curve(control, 1.15, 0.2);
}

/** Multiplies walking and sprinting, on foot, in the field and on the bases: a full sprint is 8 m/s at the default and 20 at the top. */
export function runSpeedFactor(speed: number): number {
  return curve(speed, 0.9, 2.5);
}

/** Multiplies a dive's leap speed and its cap, so a dive always outruns the sprint it comes out of. */
export function diveSpeedFactor(speed: number): number {
  return curve(speed, 0.95, 2.2);
}
