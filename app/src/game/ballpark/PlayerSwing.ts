import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { heard } from './ballSounds.js';
import type { BatPose } from './BatPose.js';
import type { BattedBall } from './BattedBall.js';
import type { BatShape } from './BatShape.js';
import { STANCE } from './field.js';
import type { Pitch } from './Pitch.js';
import { PITCH_STEP, pathAt } from './pitching.js';
import { TIMING_WINDOW, batContact } from './swing.js';
import { ZONE } from './zone.js';

const SWING_TIME = 0.3;
const CONTACT_AT = 0.4;
const RECOVER_TIME = 0.6;
const STANCE_ANGLE = -1.9;
const AIM_RATE = 0.0015;
const AIM_X = 0.6;
const AIM_Y: [number, number] = [0.2, 1.45];

const lerp = THREE.MathUtils.lerp;

/** The ball at the contact plane and what the bat did to it, or null when the bat came through after the ball had gone by. */
export function swingAtPitch(
  pitch: Pitch,
  timing: number,
  aim: THREE.Vector2,
  power: number,
  strength: number,
  bat: BatShape,
): { ball: THREE.Vector3; contact: BattedBall | null } | null {
  if (timing > TIMING_WINDOW || !Number.isFinite(pitch.crossAt)) return null;
  const ball = pathAt(pitch.path, pitch.crossAt, PITCH_STEP, new THREE.Vector3());
  const velocity = pathAt(pitch.path, pitch.crossAt + PITCH_STEP, PITCH_STEP, new THREE.Vector3()).sub(ball).divideScalar(PITCH_STEP);
  return { ball, contact: batContact({ ball, velocity, aim, timing, power, strength, bat }) };
}

/**
 * The player's swing in the stance: screen movement aims the sweet spot, a held button loads power that rises and
 * falls until let go, and the bat comes through square SWING_TIME * CONTACT_AT later. Batting practice and the
 * practice game both swing through it; what the bat meets is theirs to decide when it comes through square.
 */
export class PlayerSwing {
  readonly aimPoint = new THREE.Vector2(0, (ZONE.bottom + ZONE.top) / 2);
  private readonly swingAim = new THREE.Vector2();
  private clock = 0;
  private chargeAt: number | null = null;
  private held = false;
  private awaitingPress = false;
  private swingAt: number | null = null;
  private power = 0;
  private contactChecked = false;

  constructor(private readonly loadTime: () => number) {}

  /** Power while the swing is held: up to full over the load time, back down to nothing, and round again until let go. */
  get charge(): number | null {
    if (this.chargeAt === null) return null;
    const cycle = ((this.clock - this.chargeAt) / this.loadTime()) % 2;
    return cycle <= 1 ? cycle : 2 - cycle;
  }

  /** Moves the bat's sweet spot over the plate; dx and dy are screen movement (right and down). */
  aim(dx: number, dy: number) {
    this.aimPoint.x = THREE.MathUtils.clamp(this.aimPoint.x - dx * AIM_RATE, -AIM_X, AIM_X);
    this.aimPoint.y = THREE.MathUtils.clamp(this.aimPoint.y - dy * AIM_RATE, AIM_Y[0], AIM_Y[1]);
  }

  centreAim() {
    this.aimPoint.set(0, (ZONE.bottom + ZONE.top) / 2);
  }

  /** Back to the start once a pitch is done: the bat over the middle and no power, which takes a fresh press to load. */
  reset() {
    this.centreAim();
    this.awaitingPress = this.held;
    this.chargeAt = null;
  }

  /**
   * batting is true while in the stance and held is the swing button. When the bat comes through square,
   * square(time, aim, power) is called once with the clock at that moment.
   */
  update(clock: number, batting: boolean, held: boolean, square: (at: number, aim: THREE.Vector2, power: number) => void): BatPose {
    this.clock = clock;
    this.held = held;
    if (!batting) {
      this.chargeAt = null;
      this.swingAt = null;
      return { angle: STANCE_ANGLE, lift: 1 };
    }
    if (!held) this.awaitingPress = false;
    if (held && !this.awaitingPress && this.chargeAt === null && this.swingAt === null) this.chargeAt = clock;
    if (!held && this.chargeAt !== null) {
      this.power = Math.max(0.15, this.charge ?? 0);
      this.chargeAt = null;
      this.swingAt = clock;
      this.swingAim.copy(this.aimPoint);
      this.contactChecked = false;
      audio.play('baseball.swing', { at: heard(STANCE), volume: 0.6 + 0.4 * this.power });
    }
    const load = STANCE_ANGLE - 0.35 * (this.charge ?? 0);
    if (this.swingAt === null) return { angle: load, lift: 1 + 0.15 * (this.charge ?? 0) };

    const p = (clock - this.swingAt) / SWING_TIME;
    if (!this.contactChecked && p >= CONTACT_AT) {
      this.contactChecked = true;
      square(this.swingAt + SWING_TIME * CONTACT_AT, this.swingAim, this.power);
    }
    if (p > 1 + RECOVER_TIME / SWING_TIME) {
      this.swingAt = null;
      return { angle: STANCE_ANGLE, lift: 1 };
    }
    const start = STANCE_ANGLE - 0.35 * this.power;
    if (p < CONTACT_AT) return { angle: lerp(start, 0, p / CONTACT_AT), lift: lerp(1.15, 0.1, p / CONTACT_AT) };
    if (p < 1) return { angle: lerp(0, 2.3, (p - CONTACT_AT) / (1 - CONTACT_AT)), lift: lerp(0.1, 0.9, (p - CONTACT_AT) / (1 - CONTACT_AT)) };
    const back = (p - 1) / (RECOVER_TIME / SWING_TIME);
    return { angle: lerp(2.3, STANCE_ANGLE, back), lift: lerp(0.9, 1, back) };
  }
}
