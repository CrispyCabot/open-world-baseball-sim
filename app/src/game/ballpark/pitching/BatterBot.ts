import { DEFAULT_DIFFICULTY, DEFAULT_STAT } from '@owbs/shared';
import * as THREE from 'three';
import { BatShape } from '../BatShape.js';
import type { Count } from '../Count.js';
import { CONTACT_Z, INFIELD_SCALE } from '../field.js';
import type { BatterController } from '../fielding/BatterController.js';
import { GRAVITY } from '../flight.js';
import type { Pitch } from '../Pitch.js';
import { PITCH_STEP, crossing } from '../pitching.js';
import type { SwingDecision } from '../SwingDecision.js';
import { batContact, contactQuality } from '../swing.js';
import { faceDistance } from '../zone.js';
import { BATTER_TUNING, DECEPTION, LOFT, tune } from './tuning.js';

/** The speed a new batter expects on a regulation infield; pitches on others scale with the infield, and so does this. */
const FIRST_EXPECTED_SPEED = 37;
const TAKE: SwingDecision = { swing: false, timing: 0, batted: null };

function gaussian(): number {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
}

/** Where a pitch would cross the contact plane with no spin: what the batter reads out of the hand before it breaks. */
function outOfHand(pitch: Pitch): THREE.Vector2 {
  const [start, next] = pitch.path;
  if (!start || !next) return new THREE.Vector2();
  const v = next.clone().sub(start).divideScalar(PITCH_STEP);
  const t = v.z < 0 ? (start.z - CONTACT_Z) / -v.z : 0;
  return new THREE.Vector2(start.x + v.x * t, start.y + v.y * t - 0.5 * GRAVITY * t * t);
}

/**
 * A batter that reads each pitch with some of its break hidden, swings by where it reads the pitch against the zone
 * and the count, times the swing for the speed it expects, and meets the ball with the same bat physics as the player.
 */
export class BatterBot implements BatterController {
  difficulty = DEFAULT_DIFFICULTY;
  /** The Strength stat behind the bat speed; a season batter's Batting sets it. */
  strength = DEFAULT_STAT;
  private readonly bat = new BatShape();
  private expected = FIRST_EXPECTED_SPEED * INFIELD_SCALE;

  /** A new batter comes up not knowing the pitcher's speed yet. */
  meet() {
    this.expected = FIRST_EXPECTED_SPEED * INFIELD_SCALE;
  }

  swing(count: Count, pitch: Pitch): SwingDecision {
    if (!Number.isFinite(pitch.crossAt)) return TAKE;
    const d = this.difficulty;
    const travel = (pitch.path[0]?.z ?? 0) - CONTACT_Z;
    const speed = travel / pitch.crossAt;
    const expected = this.expected;
    this.expected += (speed - expected) * tune(BATTER_TUNING.adapt, d);

    const { ball, velocity } = crossing(pitch);
    const straight = outOfHand(pitch);
    const fooled = tune(BATTER_TUNING.misread, d) * DECEPTION[pitch.kind] * (0.5 + Math.random());
    const spread = tune(BATTER_TUNING.readSpread, d);
    const read = new THREE.Vector2(
      ball.x + (straight.x - ball.x) * fooled + gaussian() * spread,
      ball.y + (straight.y - ball.y) * fooled + gaussian() * spread,
    );
    if (Math.random() >= this.swingChance(count, faceDistance(read.x, read.y))) return TAKE;

    const twoStrikes = count.strikes >= 2;
    const ahead = count.balls > count.strikes && count.balls >= 2;
    const offSpeed = travel / expected - travel / speed;
    const timing = offSpeed * (1 - tune(BATTER_TUNING.adjust, d)) + gaussian() * tune(BATTER_TUNING.timingSpread, d) * (twoStrikes ? 0.85 : 1);
    const aimSpread = tune(BATTER_TUNING.aimSpread, d);
    const aim = new THREE.Vector2(read.x + gaussian() * aimSpread, read.y - LOFT + gaussian() * aimSpread);
    const load = tune(BATTER_TUNING.power, d) + (ahead ? 0.08 : 0) - (twoStrikes ? 0.1 : 0) + gaussian() * 0.08;
    const power = THREE.MathUtils.clamp(load, 0.3, 1);
    const batted = batContact({ ball, velocity, aim, timing, power, strength: this.strength, bat: this.bat });
    return { swing: true, timing, batted, quality: contactQuality({ ball, aim, bat: this.bat }) };
  }

  /** distance is how far off the zone the pitch was read, 0 inside it. */
  private swingChance({ balls, strikes }: Count, distance: number): number {
    const d = this.difficulty;
    let zone = tune(BATTER_TUNING.zoneSwing, d);
    let chase = tune(BATTER_TUNING.chase, d) * Math.exp(-distance / tune(BATTER_TUNING.chaseFalloff, d));
    if (strikes >= 2) {
      zone += 0.18;
      chase *= 1.5;
    } else if (balls === 3 && strikes === 0) {
      zone *= 0.35;
      chase *= 0.2;
    } else if (balls >= 2 && balls > strikes) {
      zone += 0.1;
      chase *= 0.7;
    } else if (balls === 0 && strikes === 0) {
      zone -= 0.08;
      chase *= 0.8;
    }
    return THREE.MathUtils.clamp(distance <= 0 ? zone : chase, 0, 0.97);
  }
}
