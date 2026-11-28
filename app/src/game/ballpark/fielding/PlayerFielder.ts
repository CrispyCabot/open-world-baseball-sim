import * as THREE from 'three';
import type { CameraRig } from '../../CameraRig.js';
import type { Input } from '../../Input.js';
import { FIRST_BASEMAN } from './diamond.js';
import type { FielderController } from './FielderController.js';
import type { FielderIntent } from './FielderIntent.js';
import type { FielderState } from './FielderState.js';
import type { PlayState } from './PlayState.js';

export const THROW_CHARGE_TIME = 0.55;
const TURN_RATE = 0.0025;
const REACH_RATE = 0.04;
const MIN_REACH = 4;
const MAX_REACH = 70;

/**
 * The player as a fielder: the move keys or stick relative to the camera, sprint and dive, and once the ball is
 * in hand an aimed throw. The reticle starts on the first baseman; the mouse turns it and pushes it out or in,
 * and a held click loads power that rises and falls until it is let go, as in batting.
 */
export class PlayerFielder implements FielderController {
  readonly reticle = new THREE.Vector3();
  private holding = false;
  private chargeAt: number | null = null;
  private awaitingPress = false;
  private clock = 0;
  private readonly from = new THREE.Vector3();
  private readonly intent: FielderIntent = { move: new THREE.Vector2(), sprint: false, dive: false, throw: null };

  constructor(
    private readonly input: Input,
    private readonly rig: CameraRig,
  ) {}

  /** True while the ball is in hand and the throw is being aimed. */
  get aiming(): boolean {
    return this.holding;
  }

  get charge(): number | null {
    if (this.chargeAt === null) return null;
    const cycle = ((this.clock - this.chargeAt) / THROW_CHARGE_TIME) % 2;
    return cycle <= 1 ? cycle : 2 - cycle;
  }

  /** Drops presses made before the attempt, so a stale dive or throw never fires. */
  reset() {
    this.input.takeDive();
    this.holding = false;
    this.chargeAt = null;
  }

  /** dx and dy are screen movement: right turns the throw right, up sends it further. */
  aim(dx: number, dy: number) {
    if (!this.holding) return;
    const offsetX = this.reticle.x - this.from.x;
    const offsetZ = this.reticle.z - this.from.z;
    const yaw = Math.atan2(offsetX, offsetZ) - dx * TURN_RATE;
    const reach = THREE.MathUtils.clamp(Math.hypot(offsetX, offsetZ) - dy * REACH_RATE, MIN_REACH, MAX_REACH);
    this.reticle.set(this.from.x + Math.sin(yaw) * reach, 0, this.from.z + Math.cos(yaw) * reach);
  }

  think(play: PlayState, self: FielderState): FielderIntent {
    const { intent, input } = this;
    this.clock = play.clock;
    this.from.copy(self.position);
    const holding = play.ball.holder === self.id && self.throwAt === null;
    if (holding && !this.holding) {
      this.reticle.copy(FIRST_BASEMAN);
      this.awaitingPress = input.swinging();
      this.chargeAt = null;
    }
    this.holding = holding;

    const move = input.move();
    const forward = this.rig.forward();
    intent.move.set(forward.x * move.y - forward.y * move.x, forward.y * move.y + forward.x * move.x);
    intent.sprint = input.sprinting();
    intent.dive = input.takeDive();
    intent.throw = null;
    if (!holding) {
      this.chargeAt = null;
      return intent;
    }
    const held = input.swinging();
    if (!held) this.awaitingPress = false;
    if (held && !this.awaitingPress && this.chargeAt === null) this.chargeAt = play.clock;
    if (!held && this.chargeAt !== null) {
      intent.throw = { target: this.reticle.clone(), power: Math.max(0.1, this.charge ?? 0) };
      this.chargeAt = null;
    }
    return intent;
  }
}
