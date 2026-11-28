import type { ThrowMode } from '@owbs/shared';
import * as THREE from 'three';
import type { CameraRig } from '../../CameraRig.js';
import type { Input } from '../../Input.js';
import { toWorld } from '../field.js';
import { throwTo } from './botThrows.js';
import type { FielderController } from './FielderController.js';
import type { FielderIntent } from './FielderIntent.js';
import type { FielderState } from './FielderState.js';
import type { PlayState } from './PlayState.js';
import { aimDirection } from './throws.js';

export const THROW_CHARGE_TIME = 0.55;
const TURN_RATE = 0.0025;
const LIFT_RATE = 0.0018;
const MIN_ELEVATION = -0.35;
const MAX_ELEVATION = 1;
const START_ELEVATION = 0.1;
const PICK_SLACK = 1.5;
const PICK_SPREAD = 0.07;
const CHEST = 1.1;
/** Seconds a jump press stays readable, longer than a frame. */
const JUMP_WINDOW = 0.15;

/**
 * The player as a fielder: the move keys or stick relative to the camera, sprint, dive and jump, and once the ball is
 * in hand a throw. Manual: the mouse turns the throw and raises or lowers it, and a held click loads power that
 * rises and falls until it is let go, so where the ball goes is only what the player did. Automatic: a click on
 * the fielder under the sight, or a tap on one, throws there accurately.
 */
export class PlayerFielder implements FielderController {
  mode: ThrowMode = 'manual';
  yaw = 0;
  elevation = START_ELEVATION;
  /** In automatic mode, the fielder under the sight, who a click throws to. */
  pointed: string | null = null;
  private holding = false;
  private chargeAt: number | null = null;
  private awaitingPress = false;
  private wasHeld = false;
  private clock = 0;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly chest = new THREE.Vector3();
  private readonly toward = new THREE.Vector3();
  private readonly intent: FielderIntent = { move: new THREE.Vector2(), sprint: false, dive: false, jump: false, throw: null, look: null, fieldBatted: true, takeThrows: true };

  constructor(
    private readonly input: Input,
    private readonly rig: CameraRig,
  ) {}

  /** True while the ball is in hand and the throw is being aimed. */
  get aiming(): boolean {
    return this.holding;
  }

  get automatic(): boolean {
    return this.mode === 'automatic';
  }

  get charge(): number | null {
    if (this.chargeAt === null) return null;
    const cycle = ((this.clock - this.chargeAt) / THROW_CHARGE_TIME) % 2;
    return cycle <= 1 ? cycle : 2 - cycle;
  }

  /** The way a manual throw leaves the hand right now. */
  direction(into = new THREE.Vector3()): THREE.Vector3 {
    return aimDirection(this.yaw, this.elevation, into);
  }

  /** Drops presses made before the attempt, so a stale dive, throw or tap never fires. */
  reset() {
    this.input.takeDive();
    this.input.takePick();
    this.holding = false;
    this.chargeAt = null;
    this.pointed = null;
  }

  /** dx and dy are screen movement: right turns the throw right, up raises it. */
  aim(dx: number, dy: number) {
    if (!this.holding) return;
    this.yaw -= dx * TURN_RATE;
    this.elevation = THREE.MathUtils.clamp(this.elevation - dy * LIFT_RATE, MIN_ELEVATION, MAX_ELEVATION);
  }

  think(play: PlayState, self: FielderState): FielderIntent {
    const { intent, input } = this;
    this.clock = play.clock;
    const holding = play.ball.holder === self.id && self.throwAt === null && self.jumpAt === null;
    if (holding && !this.holding) {
      const forward = this.rig.forward();
      this.yaw = Math.atan2(forward.x, forward.y);
      this.awaitingPress = input.swinging();
      this.chargeAt = null;
      input.takePick();
    }
    this.holding = holding;

    const move = input.move();
    const forward = this.rig.forward();
    intent.move.set(forward.x * move.y - forward.y * move.x, forward.y * move.y + forward.x * move.x);
    intent.sprint = input.sprinting();
    intent.dive = input.takeDive();
    intent.jump = input.takeJump(performance.now() / 1000, JUMP_WINDOW);
    intent.throw = null;
    const held = input.swinging();
    const pressed = held && !this.wasHeld && !this.awaitingPress;
    this.wasHeld = held;
    if (!held) this.awaitingPress = false;
    if (!holding) {
      this.chargeAt = null;
      this.pointed = null;
      return intent;
    }
    if (this.automatic) {
      this.pointed = this.pick(play, self, 0, 0)?.id ?? null;
      const tap = input.takePick();
      const target = tap ? this.pick(play, self, tap.x, tap.y) : pressed && this.pointed ? play.fielders.find((fielder) => fielder.id === this.pointed) : undefined;
      if (target) intent.throw = throwTo(self, target);
      return intent;
    }
    if (held && !this.awaitingPress && this.chargeAt === null) this.chargeAt = play.clock;
    if (!held && this.chargeAt !== null) {
      intent.throw = { direction: this.direction(), power: Math.max(0.1, this.charge ?? 0) };
      this.chargeAt = null;
    }
    return intent;
  }

  /** The other fielder nearest the camera ray through (x, y) on screen, in -1..1 device coordinates, if one is close to it. */
  private pick(play: PlayState, self: FielderState, x: number, y: number): FielderState | undefined {
    this.raycaster.setFromCamera(this.ndc.set(x, y), this.rig.camera);
    const { ray } = this.raycaster;
    let best: FielderState | undefined;
    let bestAngle = Infinity;
    for (const fielder of play.fielders) {
      if (fielder.id === self.id) continue;
      toWorld(fielder.position, this.chest).y += CHEST;
      const along = this.toward.subVectors(this.chest, ray.origin).dot(ray.direction);
      if (along <= 0) continue;
      const off = ray.distanceToPoint(this.chest);
      if (off > Math.max(PICK_SLACK, along * PICK_SPREAD)) continue;
      const angle = off / along;
      if (angle < bestAngle) {
        bestAngle = angle;
        best = fielder;
      }
    }
    return best;
  }
}
