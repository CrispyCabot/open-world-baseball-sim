import { DEFAULT_STAT, MAX_STAT, MIN_STAT } from '@owbs/shared';
import * as THREE from 'three';

/**
 * What a stat does, as a multiplier on the base tuning: `low` at MIN_STAT, exactly 1 at DEFAULT_STAT and `high`
 * at MAX_STAT, straight lines in between. Every player, bot or not, reads its stats through these.
 */
function curve(value: number, low: number, high: number): number {
  const v = THREE.MathUtils.clamp(value, MIN_STAT, MAX_STAT);
  return v <= DEFAULT_STAT
    ? THREE.MathUtils.lerp(low, 1, (v - MIN_STAT) / (DEFAULT_STAT - MIN_STAT))
    : THREE.MathUtils.lerp(1, high, (v - DEFAULT_STAT) / (MAX_STAT - DEFAULT_STAT));
}

/** Multiplies bat speed, so exit speed and distance: a full swing on the sweet spot against a default fastball leaves at about 97 mph at the default, 112 at the top. */
export function batSpeedFactor(strength: number): number {
  return curve(strength, 0.93, 1.18);
}

/** Multiplies every throw's release speed: a full throw goes 38 m/s at the default and about 44 at the top. */
export function throwSpeedFactor(strength: number): number {
  return curve(strength, 0.92, 1.16);
}

/** Multiplies the bat's size on top of the batting difficulty's bat scale. */
export function batSizeFactor(contact: number): number {
  return curve(contact, 0.9, 1.3);
}

/** Multiplies walking and sprinting, on foot, in the field and on the bases: a full sprint is 8 m/s at the default and 10 at the top. */
export function runSpeedFactor(speed: number): number {
  return curve(speed, 0.9, 1.25);
}

/** Multiplies a dive's leap speed and its cap, so how far it carries: up to 10% further at the top. */
export function diveSpeedFactor(speed: number): number {
  return curve(speed, 0.95, 1.1);
}
