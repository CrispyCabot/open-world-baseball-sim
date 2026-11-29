import { DEFAULT_DIFFICULTY, DEFAULT_PLAYER_STATS, MAX_DIFFICULTY, MIN_DIFFICULTY, type PlayerStats } from '@owbs/shared';
import * as THREE from 'three';
import { Avatar } from '../Avatar.js';
import type { SwingSnapshot } from '../batting/SwingSnapshot.js';
import { batSizeFactor } from '../stats/effects.js';
import type { BatPose } from './BatPose.js';
import type { BattedBall } from './BattedBall.js';
import { BatShape } from './BatShape.js';
import { batScale, chargeTime, planPitch } from './difficulty.js';
import { HOME, PITCHER, feet, fenceReach } from './field.js';
import { Fireworks } from './Fireworks.js';
import { BALL_RADIUS, PATH_STEP, flyBall } from './flight.js';
import type { HitResult } from './HitResult.js';
import type { Pitch } from './Pitch.js';
import { PITCHES, PITCH_STEP, pathAt, pitchFromMound } from './pitching.js';
import { PlayerSwing, swingAtPitch } from './PlayerSwing.js';
import { plateSnapshot } from './plateSnapshot.js';
import { StrikeZoneView } from './StrikeZoneView.js';

const WINDUP_TIME = 1.1;
const RELEASE_AT = 0.72;
const BETWEEN_PITCHES = 1.2;
const AFTER_HIT = 0.9;
const MARKER_LEAD = 0.08;
const MAX_PLAY = 5.5;
/** Seconds a long drive stays in view after it comes down. */
const LINGER = 1.5;
const MPH = 2.23694;

type Phase = 'idle' | 'windup' | 'pitch';

function describe(result: HitResult): string {
  const distance = `${feet(result.distance)} ft, ${Math.round(result.exitSpeed * MPH)} mph`;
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

/** The pitcher, the ball, the strike zone and the swing. Lives in field space (its group sits at home plate). */
export class BattingPractice {
  readonly group = new THREE.Group();
  call = '';
  callId = 0;
  homeRunFeet: number | null = null;
  homeRunId = 0;
  /** The last swing at a pitch while in the stance, kept until the next one. */
  snapshot: SwingSnapshot | null = null;
  private level = DEFAULT_DIFFICULTY;
  /** The batter's stats: Strength speeds the bat, Contact grows it; call fitBat after changing them. */
  stats: Readonly<PlayerStats> = DEFAULT_PLAYER_STATS;
  /** Whether a point in field space is inside something solid; a ball out of the park stops at the first one it meets. */
  blocked: (point: THREE.Vector3) => boolean = () => false;
  private shape = new BatShape(batScale(DEFAULT_DIFFICULTY));
  private active = false;
  private readonly pitcher = new Avatar({ skin: '#c58c63', shirt: '#e9e6df', pants: '#9aa0a6', shoes: '#26282b', hair: '#2a1d14' });
  private readonly ball = this.ballMesh();
  private readonly batted = this.ballMesh();
  private readonly trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#f2c14e', fog: false }));
  private readonly ring = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1.15, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#f2c14e', fog: false, side: THREE.DoubleSide }),
  );
  private readonly fireworks = new Fireworks();
  private readonly zone = new StrikeZoneView();
  private readonly swing = new PlayerSwing(() => chargeTime(this.level));
  private phase: Phase = 'idle';
  private clock = 0;
  private phaseAt = 0;
  private nextAt = 0;
  private pitch: Pitch | null = null;
  private swung = false;
  private hitPitch = false;
  private called = false;
  private hit: HitResult | null = null;
  private hitAt = 0;
  private pending: [THREE.Vector3, BattedBall] | null = null;

  constructor() {
    this.zone.setBat(this.shape);
    this.group.position.copy(HOME);
    this.pitcher.root.position.copy(PITCHER);
    this.pitcher.root.rotation.y = Math.PI;
    this.pitcher.root.visible = false;
    this.trail.visible = false;
    this.trail.frustumCulled = false;
    this.ring.visible = false;
    this.group.add(this.pitcher.root, this.ball, this.batted, this.trail, this.ring, this.fireworks.group, this.zone.group);
  }

  private ballMesh(): THREE.Mesh {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS * 1.5, 12, 8), new THREE.MeshStandardMaterial({ color: '#f7f4ec', roughness: 0.5 }));
    ball.castShadow = true;
    ball.visible = false;
    return ball;
  }

  get practicing(): boolean {
    return this.active;
  }

  get difficulty(): number {
    return this.level;
  }

  set difficulty(value: number) {
    this.level = THREE.MathUtils.clamp(Math.round(value), MIN_DIFFICULTY, MAX_DIFFICULTY);
    this.fitBat();
  }

  /** The bat for this difficulty, grown by the batter's Contact. */
  fitBat() {
    const scale = Math.round(batScale(this.level) * batSizeFactor(this.stats.contact) * 100) / 100;
    if (scale === this.shape.scale) return;
    this.shape = new BatShape(scale);
    this.zone.setBat(this.shape);
  }

  get bat(): BatShape {
    return this.shape;
  }

  /** Power while the swing is held: up to full over the load time, back down to nothing, and round again until let go. */
  get charge(): number | null {
    return this.swing.charge;
  }

  /** Moves the bat's sweet spot over the plate; dx and dy are screen movement (right and down). */
  aim(dx: number, dy: number) {
    this.swing.aim(dx, dy);
  }

  centreAim() {
    this.swing.centreAim();
  }

  setActive(active: boolean) {
    this.active = active;
    this.pitcher.root.visible = active;
    this.pitcher.root.position.copy(PITCHER);
    this.phase = 'idle';
    this.nextAt = this.clock + BETWEEN_PITCHES;
    this.ball.visible = false;
    this.pitch = null;
    this.pending = null;
    this.zone.showMarker(null);
    this.pitcher.throwing(null);
  }

  /** batting is true while the player stands in the box with the bat; swinging is the held swing button. */
  update(dt: number, batting: boolean, swinging: boolean): BatPose {
    this.clock += dt;
    if (!batting) this.snapshot = null;
    this.fireworks.update(dt);
    this.zone.setVisible(batting);
    this.zone.setAim(this.swing.aimPoint);
    const pose = this.swing.update(this.clock, batting, swinging, (at, aim, power) => this.tryContact(at, aim, power));
    this.zone.setPower(this.charge);
    this.updatePlay(batting);
    this.updateBatted();
    this.pitcher.update(dt, 0, false, false);
    return pose;
  }

  private enter(phase: Phase) {
    this.phase = phase;
    this.phaseAt = this.clock;
  }

  private say(text: string) {
    this.call = text;
    this.callId++;
  }

  /** squareAt is when the bat came through square; the ball's state at the contact plane decides the rest. */
  private tryContact(squareAt: number, aim: THREE.Vector2, power: number) {
    const { pitch } = this;
    if (this.phase !== 'pitch' || !pitch || this.hitPitch || !Number.isFinite(pitch.crossAt)) return;
    const timing = squareAt - (this.phaseAt + pitch.crossAt);
    const met = swingAtPitch(pitch, timing, aim, power, this.stats.strength, this.shape);
    const ball = met?.ball ?? pathAt(pitch.path, pitch.crossAt, PITCH_STEP, new THREE.Vector3());
    this.snapshot = plateSnapshot({ ball, aim, timing, power, bat: this.shape }, !!met?.contact);
    if (!met) return;
    this.swung = true;
    if (!met.contact) return;
    this.hitPitch = true;
    this.pending = [met.ball, met.contact];
  }

  /** Plays out a decided contact once the pitch has actually reached the bat. */
  private playHit([ball, contact]: [THREE.Vector3, BattedBall]) {
    this.pending = null;
    const result = this.stopAtObstacle(flyBall(ball, contact.velocity, contact.spin));
    this.hit = result;
    this.hitAt = this.clock;
    this.ball.visible = false;
    this.batted.visible = true;
    this.showPath(result);
    this.say(describe(result));
    if (result.kind === 'homeRun') {
      this.homeRunFeet = feet(result.distance);
      this.homeRunId++;
      const landing = result.path[result.landing] ?? new THREE.Vector3(0, 0, 100);
      this.fireworks.launch(
        Array.from({ length: 6 }, (_, n) => {
          const along = landing.clone().setY(0).normalize();
          return along.multiplyScalar(fenceReach(along.x, along.z) + 4 + Math.random() * 25).add(new THREE.Vector3((n - 2.5) * 9, 22 + Math.random() * 10, 0));
        }),
      );
    }
  }

  /** Cuts the flight where it first runs into a building or stand beyond the wall; the distance stays the full carry. */
  private stopAtObstacle(result: HitResult): HitResult {
    const hit = result.path.findIndex((point) => Math.hypot(point.x, point.z) > fenceReach(point.x, point.z) && this.blocked(point));
    if (hit < 0) return result;
    return { ...result, path: result.path.slice(0, hit + 1), landing: Math.min(result.landing, hit) };
  }

  private showPath(result: HitResult) {
    const points = result.path.slice(0, result.landing + 1);
    this.trail.geometry.dispose();
    this.trail.geometry = new THREE.BufferGeometry().setFromPoints(points);
    this.trail.visible = true;
    const landing = result.path[result.landing];
    if (landing) {
      this.ring.position.set(landing.x, Math.max(0, landing.y - BALL_RADIUS) + 0.04, landing.z);
      this.ring.visible = result.kind !== 'foul';
    }
  }

  private throwNext() {
    const plan = planPitch(this.level);
    this.pitch = pitchFromMound(plan.kind, plan.fastball, plan.target);
    this.swung = false;
    this.hitPitch = false;
    this.pending = null;
    this.called = false;
    this.zone.showMarker(null);
    this.ball.visible = true;
    this.enter('pitch');
  }

  private callPitch(pitch: Pitch) {
    const thrown = `${Math.round(pitch.speed * MPH)} mph ${PITCHES[pitch.kind].name}`;
    if (this.swung) this.say(`Swing and a miss, ${thrown}`);
    else if (pitch.call.strike) this.say(`Strike, ${thrown}`);
    else this.say(`${pitch.inDirt ? 'Ball in the dirt' : 'Ball'}, ${thrown}`);
  }

  private updatePlay(batting: boolean) {
    const since = this.clock - this.phaseAt;
    switch (this.phase) {
      case 'idle':
        this.pitcher.throwing(null);
        if (this.active && batting && this.clock >= this.nextAt) this.enter('windup');
        break;
      case 'windup': {
        const t = since / WINDUP_TIME;
        this.pitcher.throwing(Math.min(1, t));
        if (t >= RELEASE_AT) {
          this.throwNext();
          this.phaseAt = this.clock - (t - RELEASE_AT) * WINDUP_TIME;
        }
        break;
      }
      case 'pitch': {
        const { pitch } = this;
        if (!pitch) {
          this.enter('idle');
          break;
        }
        const throwT = RELEASE_AT + since / WINDUP_TIME;
        this.pitcher.throwing(throwT < 1 ? throwT : null);
        pathAt(pitch.path, since, PITCH_STEP, this.ball.position);
        if (since >= pitch.crossAt - MARKER_LEAD) this.zone.showMarker(pitch.marker);
        if (this.pending && since >= pitch.crossAt) this.playHit(this.pending);
        if (!this.called && since >= pitch.crossAt) {
          this.called = true;
          if (!this.hitPitch) this.callPitch(pitch);
        }
        const played = this.hitPitch && !this.pending;
        if (played || since >= (pitch.path.length - 1) * PITCH_STEP) {
          this.ball.visible = false;
          this.phase = 'idle';
          this.nextAt = this.clock + (played ? AFTER_HIT : BETWEEN_PITCHES);
          this.swing.reset();
        }
        break;
      }
    }
  }

  /** The batted ball plays out on its own clock, so the next pitch can come while it is still in the air. */
  private updateBatted() {
    const { hit } = this;
    if (!hit) return;
    const since = this.clock - this.hitAt;
    const at = hit.path[Math.min(hit.path.length - 1, Math.floor(since / PATH_STEP))];
    if (at) this.batted.position.copy(at);
    if (since > Math.min(Math.max(MAX_PLAY, hit.landing * PATH_STEP + LINGER), hit.path.length * PATH_STEP + 0.8)) {
      this.hit = null;
      this.batted.visible = false;
      this.trail.visible = false;
      this.ring.visible = false;
    }
  }
}
