import * as THREE from 'three';
import { Avatar } from '../Avatar.js';
import type { BatPose } from './BatPose.js';
import { CONTACT_Z, HOME, MOUND, PITCHER, feet } from './field.js';
import { Fireworks } from './Fireworks.js';
import { BALL_RADIUS, GRAVITY, PATH_STEP, flyBall } from './flight.js';
import type { HitResult } from './HitResult.js';

const CHARGE_TIME = 0.8;
const SWING_TIME = 0.3;
const CONTACT_AT = 0.4;
const RECOVER_TIME = 0.6;
const WINDOW = 0.09;
const WINDUP_TIME = 1.1;
const RELEASE_AT = 0.72;
const BETWEEN_PITCHES = 1.6;
const MAX_PLAY = 5.5;
const STANCE_ANGLE = -1.9;

type Phase = 'idle' | 'windup' | 'pitch' | 'hit' | 'done';

const lerp = THREE.MathUtils.lerp;

function describe(result: HitResult): string {
  const distance = `${feet(result.distance)} ft`;
  switch (result.kind) {
    case 'homeRun':
      return `Home run, ${distance}`;
    case 'fly':
      return `Fly ball, ${distance}`;
    case 'line':
      return `Line drive, ${distance}`;
    case 'ground':
      return `Ground ball, ${distance}`;
    case 'foul':
      return 'Foul ball';
  }
}

/** The pitcher, the ball and the swing. Lives in field space (its group sits at home plate). */
export class BattingPractice {
  readonly group = new THREE.Group();
  call = '';
  callId = 0;
  homeRunFeet: number | null = null;
  homeRunId = 0;
  private active = false;
  private readonly pitcher = new Avatar({ skin: '#c58c63', shirt: '#e9e6df', pants: '#9aa0a6', shoes: '#26282b', hair: '#2a1d14' });
  private readonly ball = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_RADIUS * 1.5, 12, 8),
    new THREE.MeshStandardMaterial({ color: '#f7f4ec', roughness: 0.5 }),
  );
  private readonly trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#f2c14e', fog: false }));
  private readonly marker = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1.15, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#f2c14e', fog: false, side: THREE.DoubleSide }),
  );
  private readonly fireworks = new Fireworks();
  private phase: Phase = 'idle';
  private clock = 0;
  private phaseAt = 0;
  private readonly release = new THREE.Vector3();
  private readonly pitchVelocity = new THREE.Vector3();
  private contactTime = 0;
  private hit: HitResult | null = null;
  private swung = false;
  private chargeAt: number | null = null;
  private swingAt: number | null = null;
  private power = 0;
  private contactChecked = false;

  constructor() {
    this.group.position.copy(HOME);
    this.pitcher.root.position.copy(PITCHER);
    this.pitcher.root.rotation.y = Math.PI;
    this.pitcher.root.visible = false;
    this.ball.castShadow = true;
    this.ball.visible = false;
    this.trail.visible = false;
    this.trail.frustumCulled = false;
    this.marker.visible = false;
    this.group.add(this.pitcher.root, this.ball, this.trail, this.marker, this.fireworks.group);
  }

  get practicing(): boolean {
    return this.active;
  }

  /** Charge from 0 to 1 while the swing is being loaded, else null. */
  get charge(): number | null {
    return this.chargeAt === null ? null : Math.min(1, (this.clock - this.chargeAt) / CHARGE_TIME);
  }

  setActive(active: boolean) {
    this.active = active;
    this.pitcher.root.visible = active;
    this.reset();
  }

  /** batting is true while the player stands in the box with the bat; swinging is the held swing button. */
  update(dt: number, batting: boolean, swinging: boolean): BatPose {
    this.clock += dt;
    this.fireworks.update(dt);
    const pose = this.updateSwing(batting, swinging);
    this.updatePlay(batting);
    this.pitcher.update(dt, 0, false, false);
    return pose;
  }

  private reset() {
    this.phase = 'idle';
    this.phaseAt = this.clock;
    this.ball.visible = false;
    this.pitcher.throwing(null);
  }

  private enter(phase: Phase) {
    this.phase = phase;
    this.phaseAt = this.clock;
  }

  private say(text: string) {
    this.call = text;
    this.callId++;
  }

  private updateSwing(batting: boolean, swinging: boolean): BatPose {
    if (!batting) {
      this.chargeAt = null;
      this.swingAt = null;
      return { angle: STANCE_ANGLE, lift: 1 };
    }
    if (swinging && this.chargeAt === null && this.swingAt === null) this.chargeAt = this.clock;
    if (!swinging && this.chargeAt !== null) {
      this.power = Math.max(0.15, this.charge ?? 0);
      this.chargeAt = null;
      this.swingAt = this.clock;
      this.contactChecked = false;
    }
    const load = STANCE_ANGLE - 0.35 * (this.charge ?? 0);
    if (this.swingAt === null) return { angle: load, lift: 1 + 0.15 * (this.charge ?? 0) };

    const p = (this.clock - this.swingAt) / SWING_TIME;
    if (!this.contactChecked && p >= CONTACT_AT) {
      this.contactChecked = true;
      this.tryContact(this.swingAt + SWING_TIME * CONTACT_AT);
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

  private tryContact(at: number) {
    if (this.phase !== 'pitch') return;
    this.swung = true;
    const error = at - (this.phaseAt + this.contactTime);
    if (Math.abs(error) > WINDOW) return;
    const quality = 1 - Math.abs(error) / WINDOW;
    const speed = (20 + 25 * this.power) * (0.45 + 0.55 * quality);
    const launch = lerp(-6, 31, quality) + (Math.random() - 0.5) * 10;
    const spray = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(-error / WINDOW, -1.3, 1.3) * 42 + (Math.random() - 0.5) * 10);
    const pitched = this.ballAt(this.contactTime);
    const angle = THREE.MathUtils.degToRad(launch);
    const velocity = new THREE.Vector3(Math.sin(spray) * Math.cos(angle), Math.sin(angle), Math.cos(spray) * Math.cos(angle)).multiplyScalar(speed);
    const result = flyBall(pitched, velocity, launch);
    this.hit = result;
    this.enter('hit');
    this.showPath(result);
    this.say(describe(result));
    if (result.kind === 'homeRun') {
      this.homeRunFeet = feet(result.distance);
      this.homeRunId++;
      const landing = result.path[result.landing] ?? new THREE.Vector3(0, 0, 100);
      this.fireworks.launch(
        Array.from({ length: 6 }, (_, n) => {
          const along = landing.clone().setY(0).normalize();
          return along.multiplyScalar(80 + Math.random() * 25).add(new THREE.Vector3((n - 2.5) * 9, 22 + Math.random() * 10, 0));
        }),
      );
    }
  }

  private ballAt(t: number): THREE.Vector3 {
    return this.release.clone().addScaledVector(this.pitchVelocity, t).add(new THREE.Vector3(0, -0.5 * GRAVITY * t * t, 0));
  }

  private showPath(result: HitResult) {
    const points = result.path.slice(0, result.landing + 1);
    this.trail.geometry.dispose();
    this.trail.geometry = new THREE.BufferGeometry().setFromPoints(points);
    this.trail.visible = true;
    const landing = result.path[result.landing];
    if (landing) {
      this.marker.position.set(landing.x, 0.04, landing.z);
      this.marker.visible = result.kind !== 'foul';
    }
  }

  private pitch() {
    this.release.set(0.35, PITCHER.y + 1.75, MOUND - 0.9);
    const target = new THREE.Vector3((Math.random() - 0.5) * 0.36, 0.62 + Math.random() * 0.43, 0);
    const speed = 25 + Math.random() * 4;
    const travel = this.release.z - target.z;
    const time = travel / speed;
    this.pitchVelocity.set(
      (target.x - this.release.x) / time,
      (target.y - this.release.y + 0.5 * GRAVITY * time * time) / time,
      -speed,
    );
    this.contactTime = (this.release.z - CONTACT_Z) / speed;
    this.swung = false;
    this.hit = null;
    this.trail.visible = false;
    this.marker.visible = false;
    this.ball.visible = true;
    this.enter('pitch');
  }

  private updatePlay(batting: boolean) {
    const since = this.clock - this.phaseAt;
    switch (this.phase) {
      case 'idle':
        if (this.active && batting && since > BETWEEN_PITCHES) this.enter('windup');
        break;
      case 'windup': {
        const t = since / WINDUP_TIME;
        this.pitcher.throwing(Math.min(1, t));
        if (t >= RELEASE_AT) {
          this.pitch();
          this.phaseAt = this.clock - (t - RELEASE_AT) * WINDUP_TIME;
        }
        break;
      }
      case 'pitch': {
        const t = this.clock - this.phaseAt;
        const throwT = RELEASE_AT + t / WINDUP_TIME;
        this.pitcher.throwing(throwT < 1 ? throwT : null);
        const at = this.ballAt(t);
        this.ball.position.copy(at);
        if (at.z < -11.6 || at.y < BALL_RADIUS) {
          this.say(this.swung ? 'Swing and a miss' : 'Taken');
          this.enter('done');
        }
        break;
      }
      case 'hit': {
        this.pitcher.throwing(null);
        const path = this.hit?.path ?? [];
        const index = Math.min(path.length - 1, Math.floor(since / PATH_STEP));
        const at = path[index];
        if (at) this.ball.position.copy(at);
        if (since > Math.min(MAX_PLAY, path.length * PATH_STEP + 0.8)) this.enter('done');
        break;
      }
      case 'done':
        this.pitcher.throwing(null);
        if (since > 0.6) this.reset();
        break;
    }
  }
}
