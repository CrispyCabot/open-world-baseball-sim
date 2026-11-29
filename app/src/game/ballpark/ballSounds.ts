import { audio } from '../audio/audio.js';
import type { SoundPosition } from '../audio/SoundPosition.js';
import type { BattedBall } from './BattedBall.js';
import { FOUL_ANGLE, HOME, INFIELD_SCALE, MOUND, fenceReach } from './field.js';

/** Where the plate umpire stands, behind the catcher, in field space. */
export const UMPIRE = { x: 0, z: -2 };
const INFIELD_ARC = 29;
const HOME_CIRCLE = 4;
const TRACK_WIDTH = 4.5;
const BUNT_POWER = 0.25;
const STRUCK_MS = 400;

let struckAt = -Infinity;

/** A point in field space (the ballpark's groups sit at home plate) as a world position for a sound. */
export function heard(point: { x: number; z: number }): SoundPosition {
  return { x: point.x + HOME.x, z: point.z + HOME.z };
}

/** Whether the ball bounces off dirt (the infield, the plate's circle or the warning track) or grass at a point in field space. */
export function dirtAt(x: number, z: number): boolean {
  const distance = Math.hypot(x, z);
  if (distance < HOME_CIRCLE * INFIELD_SCALE) return true;
  const reach = fenceReach(x, z);
  if (distance <= reach && distance > reach - TRACK_WIDTH) return true;
  return Math.abs(Math.atan2(x, z)) <= FOUL_ANGLE + 0.05 && Math.hypot(x, z - MOUND) < INFIELD_ARC * INFIELD_SCALE;
}

/** True just after a bat (or a batter) met the ball, so a pitch still on its old path does not pop into the mitt as well. */
export function struckRecently(): boolean {
  return performance.now() - struckAt < STRUCK_MS;
}

/** A contact quality for a batted ball known only by its exit speed, such as a fielding drill's planned ball. */
export function qualityFromExit(speed: number): number {
  return Math.min(1, Math.max(0, (speed - 22) / 20));
}

/**
 * The bat meeting the ball at `from` (field space): a foul tip when it glances back, a tap on the softest swing, else a
 * crack from a dull thunk off the end or the hands up to a sharp crack off the barrel as quality goes 0 to 1.
 */
export function playContact(quality: number, batted: BattedBall, power: number, from: { x: number; z: number }) {
  struckAt = performance.now();
  const at = heard(from);
  const swing = 0.6 + 0.4 * Math.min(1, power);
  if (batted.velocity.z < 0) audio.play('baseball.bat.tip', { at });
  else if (power <= BUNT_POWER) audio.play('baseball.bat.bunt', { at });
  else if (quality >= 0.7) audio.play('baseball.bat.barrel', { at, volume: swing });
  else if (quality >= 0.35) audio.play('baseball.bat.crack', { at, volume: swing * (0.75 + 0.35 * quality) });
  else audio.play('baseball.bat.thunk', { at, volume: swing * 0.85 });
}

/** The plate umpire's call on a pitch nobody hit; a third strike is called louder and a touch higher. */
export function callPitch(call: 'strike' | 'ball' | 'hitByPitch' | 'strikeout') {
  const at = heard(UMPIRE);
  if (call === 'strikeout') audio.play('baseball.ump.strike', { at, volume: 1.25, pitch: 1.08, delay: 0.12 });
  else if (call === 'strike') audio.play('baseball.ump.strike', { at, delay: 0.12 });
  else if (call === 'ball') audio.play('baseball.ump.ball', { at, delay: 0.15 });
  else if (call === 'hitByPitch') {
    struckAt = performance.now();
    audio.play('baseball.hitByPitch', { at: heard({ x: 0.9, z: 0 }) });
  }
}
