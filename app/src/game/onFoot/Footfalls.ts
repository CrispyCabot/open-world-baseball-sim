import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { SoundPosition } from '../audio/SoundPosition.js';
import { SPRINT_SPEED, WALK_SPEED, type Player } from '../Player.js';
import { runSpeedFactor } from '../stats/effects.js';
import type { Surface } from './surface.js';

const STEP_GAP = 0.14;
const MOVING = 0.6;
/** Upward speed off the ground that counts as a take-off; a jump leaves faster than a dive. */
const TAKE_OFF = 1.5;
const JUMP_TAKE_OFF = 3.8;
/** Falling speeds at which a landing starts to sound, and at which it is as hard as it gets. */
const SOFT_LANDING = 3.2;
const HARD_LANDING = 11;
const BREATH_AFTER = 3;
const BREATH_EVERY = 0.8;
const BREATH_FULL = 4;
const BREATH_CAP = 10;

/** The player's own feet and body: a step on each footfall of the walk or run cycle, jumps, landings, crouching and breath after a long sprint. */
export class Footfalls {
  private strides: number | null = null;
  private sinceStep = 0;
  private grounded = true;
  private fall = 0;
  private crouching = false;
  private sprinted = 0;
  private breathIn = 0;
  private exhale = false;
  private readonly spot: SoundPosition = { x: 0, z: 0 };

  /** Once a frame; `strides` and `pace` come from the player's figure, and `active` is false while it is out of play (driving, held). */
  update(dt: number, player: Player, strides: number, pace: number, surface: Surface, active: boolean) {
    this.sinceStep += dt;
    if (!active) {
      this.strides = null;
      this.grounded = true;
      this.fall = 0;
      this.sprinted = 0;
      this.crouching = player.crouching;
      return;
    }
    const { position, velocity } = player;
    const spot = this.spot;
    spot.x = position.x;
    spot.z = position.z;
    const step = `city.step.${surface}`;
    const run = THREE.MathUtils.clamp((pace / runSpeedFactor(player.speed) - WALK_SPEED) / (SPRINT_SPEED - WALK_SPEED), 0, 1);

    if (this.strides !== null && strides !== this.strides && player.onGround && pace > MOVING && this.sinceStep > STEP_GAP) {
      this.sinceStep = 0;
      audio.play(step, { at: spot, volume: player.crouching ? 0.4 : 0.8 + 0.5 * run, pitch: player.crouching ? 0.92 : 1 + 0.06 * run });
    }
    this.strides = strides;

    const grounded = player.onGround;
    if (this.grounded && !grounded && velocity.y > TAKE_OFF) audio.play(velocity.y > JUMP_TAKE_OFF ? 'city.jump' : 'city.dive', { at: spot });
    if (!grounded) this.fall = Math.max(this.fall, -velocity.y);
    else if (!this.grounded) {
      if (player.diveAmount > 0) {
        audio.play('city.slide', { at: spot });
        audio.play(step, { at: spot, volume: 0.8 });
      } else if (this.fall > SOFT_LANDING) {
        const hard = THREE.MathUtils.clamp((this.fall - SOFT_LANDING) / (HARD_LANDING - SOFT_LANDING), 0, 1);
        audio.play('city.land', { at: spot, volume: 0.35 + 0.75 * hard, pitch: 1.05 - 0.15 * hard });
        audio.play(step, { at: spot, volume: 0.7 + 0.6 * hard });
      }
      this.fall = 0;
    }
    this.grounded = grounded;

    if (player.crouching !== this.crouching) {
      this.crouching = player.crouching;
      audio.play('city.crouch', { at: spot, pitch: player.crouching ? 0.9 : 1.1, volume: 0.8 });
    }
    this.breathe(dt, grounded && run > 0.5 && !player.crouching);
  }

  /** Breathing comes in after a few seconds of sprinting, grows a little, and fades out once the sprint stops. */
  private breathe(dt: number, sprinting: boolean) {
    this.sprinted = sprinting ? Math.min(BREATH_CAP, this.sprinted + dt) : Math.max(0, this.sprinted - dt * 2);
    if (this.sprinted <= BREATH_AFTER) return;
    this.breathIn -= dt;
    if (this.breathIn > 0) return;
    this.breathIn = BREATH_EVERY;
    this.exhale = !this.exhale;
    const tired = Math.min(1, (this.sprinted - BREATH_AFTER) / BREATH_FULL);
    audio.play('city.breath', { volume: 0.35 + 0.45 * tired, pitch: this.exhale ? 1 : 1.25 });
  }
}
