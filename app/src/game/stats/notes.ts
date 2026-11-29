import { DEFAULT_DIFFICULTY, type Stat } from '@owbs/shared';
import * as THREE from 'three';
import { BatShape } from '../ballpark/BatShape.js';
import { fastballSpeed } from '../ballpark/difficulty.js';
import { MOUND, PITCHER, feet } from '../ballpark/field.js';
import { throwSpeed } from '../ballpark/fielding/throws.js';
import { flyBall } from '../ballpark/flight.js';
import { ARM } from '../ballpark/pitching/tuning.js';
import { crossing, throwPitch } from '../ballpark/pitching.js';
import { batContact } from '../ballpark/swing.js';
import { SPRINT_SPEED } from '../Player.js';
import { batSizeFactor, pitchSpreadFactor, runSpeedFactor, throwSpeedFactor } from './effects.js';

const MPH = 2.23694;
const carries = new Map<number, number>();
let pitch: ReturnType<typeof crossing> | null = null;

/** The longest carry in feet of a full, perfectly timed swing at this Strength against a default fastball down the middle. */
function maxCarry(strength: number): number {
  const known = carries.get(strength);
  if (known !== undefined) return known;
  pitch ??= crossing(throwPitch('fastball', fastballSpeed(DEFAULT_DIFFICULTY), new THREE.Vector3(0.35, PITCHER.y + 1.75, MOUND - 0.9), new THREE.Vector2(0, 0.75)));
  const { ball, velocity } = pitch;
  const bat = new BatShape();
  const aim = new THREE.Vector2();
  let best = 0;
  for (let along = -0.01; along <= 0.011; along += 0.01) {
    for (let offset = 0; offset <= 0.06; offset += 0.004) {
      const contact = batContact({ ball, velocity, aim: aim.set(ball.x - along, ball.y - offset), timing: 0, power: 1, strength, bat });
      if (contact) best = Math.max(best, flyBall(ball, contact.velocity, contact.spin).distance);
    }
  }
  const carry = Math.round(feet(best) / 5) * 5;
  carries.set(strength, carry);
  return carry;
}

/** What a stat's value means in play, for the Stats tab. */
export function statNote(stat: Stat, value: number): string {
  switch (stat) {
    case 'strength':
      return `About ${maxCarry(value)} ft max carry, ${Math.round(ARM.fastest * throwSpeedFactor(value) * MPH)} mph fastball, ${Math.round(throwSpeed(1, value) * MPH)} mph throws.`;
    case 'contact':
      return `Bat ${batSizeFactor(value).toFixed(2)}x the size the batting difficulty gives.`;
    case 'speed':
      return `Sprints at ${Math.round(SPRINT_SPEED * runSpeedFactor(value) * MPH)} mph (${runSpeedFactor(value).toFixed(2)}x).`;
    case 'control':
      return `Pitches stray ${pitchSpreadFactor(value).toFixed(2)}x as far from the aim as the pitching difficulty gives.`;
  }
}
