import { DEFAULT_DIFFICULTY, DEFAULT_PLAYER_STATS, MAX_DIFFICULTY, MIN_DIFFICULTY, type PlayerStats } from '@owbs/shared';
import * as THREE from 'three';
import { createBall } from './ballMesh.js';
import { callPitch as callPitchSound } from './ballSounds.js';
import type { Avatar } from '../Avatar.js';
import type { SwingSnapshot } from '../batting/SwingSnapshot.js';
import { batSizeFactor } from '../stats/effects.js';
import type { BatPose } from './BatPose.js';
import type { BattedBall } from './BattedBall.js';
import { BatShape } from './BatShape.js';
import { BattingDefence } from './BattingDefence.js';
import { batScale, chargeTime, planPitch } from './difficulty.js';
import { HOME, feet, fenceReach } from './field.js';
import { Fireworks } from './Fireworks.js';
import { BALL_RADIUS, PATH_STEP, flyBall } from './flight.js';
import type { HitResult } from './HitResult.js';
import type { Pitch } from './Pitch.js';
import { PITCHES, PITCH_STEP, pathAt, pitchFromMound } from './pitching.js';
import { PitchSounds } from './PitchSounds.js';
import { PlayerAtBat } from './PlayerAtBat.js';

const WINDUP_TIME = 1.1;
const RELEASE_AT = 0.72;
const BETWEEN_PITCHES = 1.2;
const AFTER_HIT = 0.9;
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

/**
 * The pitch, the strike zone and the swing, with a full bot defence behind the pitcher that fields every ball in play
 * while the player runs it out. Lives in field space (its group sits at home plate).
 */
export class BattingPractice {
  readonly group = new THREE.Group();
  call = '';
  callId = 0;
  homeRunFeet: number | null = null;
  homeRunId = 0;
  /** Counts every ball put in play, so a watcher can read each hit's kind once. */
  hitId = 0;
  private level = DEFAULT_DIFFICULTY;
  /** The batter's stats: Strength speeds the bat, Contact grows it; call fitBat after changing them. */
  stats: Readonly<PlayerStats> = DEFAULT_PLAYER_STATS;
  /** Whether a point in field space is inside something solid; a ball out of the park stops at the first one it meets. */
  blocked: (point: THREE.Vector3) => boolean = () => false;
  private active = false;
  private readonly defence = new BattingDefence();
  private readonly ball = this.ballMesh();
  /** Set on the frame the ball is put in play, for the park to take the player out of the stance. */
  private contacted = false;
  /** Set on the frame the play after contact ends. */
  private ended = false;
  private readonly trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#f2c14e', fog: false }));
  private readonly ring = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1.15, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#f2c14e', fog: false, side: THREE.DoubleSide }),
  );
  private readonly fireworks = new Fireworks();
  private readonly atBat = new PlayerAtBat(() => chargeTime(this.level));
  private readonly pitchSounds = new PitchSounds();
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
    this.atBat.setBat(new BatShape(batScale(DEFAULT_DIFFICULTY)));
    this.group.position.copy(HOME);
    this.trail.visible = false;
    this.trail.frustumCulled = false;
    this.ring.visible = false;
    this.group.add(this.defence.group, this.ball, this.trail, this.ring, this.fireworks.group, this.atBat.group);
  }

  private ballMesh(): THREE.Object3D {
    const ball = createBall();
      ball.visible = false;
    return ball;
  }

  /** The last swing at a pitch while in the stance, kept until the next one. */
  get snapshot(): SwingSnapshot | null {
    return this.atBat.snapshot;
  }

  /** The kind of the last ball put in play, until the next pitch. */
  get hitKind(): HitResult['kind'] | null {
    return this.hit?.kind ?? null;
  }

  get practicing(): boolean {
    return this.active;
  }

  /** True from contact until the play is over, while the player runs the bases. */
  get live(): boolean {
    return this.defence.live;
  }

  /** What the player on the bases should do next, while a play is live. */
  get runPrompt(): string {
    return this.defence.prompt;
  }

  /** True once, on the frame the ball was put in play. */
  takeContact(): boolean {
    const contacted = this.contacted;
    this.contacted = false;
    return contacted;
  }

  /** True once, on the frame the play after contact ended. */
  takeEnded(): boolean {
    const ended = this.ended;
    this.ended = false;
    return ended;
  }

  /** Ends the play where it stands, home run trot included, and sends the fielders back. */
  endPlay() {
    this.defence.clear();
  }

  /** The player is back in the box: the next pitch comes after the usual wait. */
  stepIn() {
    this.nextAt = this.clock + BETWEEN_PITCHES;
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
    if (scale === this.atBat.bat.scale) return;
    this.atBat.setBat(new BatShape(scale));
  }

  get bat(): BatShape {
    return this.atBat.bat;
  }

  /** Power while the swing is held: up to full over the load time, back down to nothing, and round again until let go. */
  get charge(): number | null {
    return this.atBat.charge;
  }

  /** Moves the bat's sweet spot over the plate; dx and dy are screen movement (right and down). */
  aim(dx: number, dy: number) {
    this.atBat.aim(dx, dy);
  }

  centreAim() {
    this.atBat.centreAim();
  }

  setActive(active: boolean) {
    this.active = active;
    this.defence.setVisible(active);
    this.contacted = false;
    this.ended = false;
    this.phase = 'idle';
    this.nextAt = this.clock + BETWEEN_PITCHES;
    this.ball.visible = false;
    this.pitch = null;
    this.pending = null;
    this.atBat.clearMarker();
    this.defence.pitcherPose(null);
  }

  /** batting is true while the player stands in the box with the bat; swinging is the held swing button; at is their feet in field space. */
  update(dt: number, batting: boolean, swinging: boolean, at: THREE.Vector3, avatar: Avatar): BatPose {
    this.clock += dt;
    this.defence.stats = this.stats;
    if (!batting) this.atBat.snapshot = null;
    this.fireworks.update(dt);
    const pose = this.atBat.update(this.clock, batting, swinging, (at, aim, power) => this.tryContact(at, aim, power));
    this.updatePlay(batting);
    this.updateBatted();
    if (this.active) {
      const outcome = this.defence.update(dt, at, avatar, batting);
      if (outcome) {
        this.ended = true;
        this.say(outcome.call);
      }
    }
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
    const met = this.atBat.meet(pitch, timing, aim, power, this.stats.strength);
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
    this.hitId++;
    this.hitAt = this.clock;
    this.ball.visible = false;
    this.showPath(result);
    if (this.active) {
      this.defence.start(result);
      this.contacted = true;
    }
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
    this.atBat.clearMarker();
    this.ball.visible = true;
    this.enter('pitch');
  }

  private callPitch(pitch: Pitch) {
    const thrown = `${Math.round(pitch.speed * MPH)} mph ${PITCHES[pitch.kind].name}`;
    if (this.swung) this.say(`Swing and a miss, ${thrown}`);
    else if (pitch.call.strike) this.say(`Strike, ${thrown}`);
    else this.say(`${pitch.inDirt ? 'Ball in the dirt' : 'Ball'}, ${thrown}`);
    if (!this.swung) callPitchSound(pitch.call.strike ? 'strike' : 'ball');
  }

  private updatePlay(batting: boolean) {
    const since = this.clock - this.phaseAt;
    switch (this.phase) {
      case 'idle':
        this.defence.pitcherPose(null);
        if (this.active && batting && this.clock >= this.nextAt && !this.defence.live) {
          this.defence.clear();
          this.enter('windup');
        }
        break;
      case 'windup': {
        const t = since / WINDUP_TIME;
        this.defence.pitcherPose(Math.min(1, t));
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
        this.defence.pitcherPose(throwT < 1 ? throwT : null);
        pathAt(pitch.path, since, PITCH_STEP, this.ball.position);
        if (!this.hitPitch) this.pitchSounds.follow(pitch.path, PITCH_STEP, since);
        this.atBat.markPitch(pitch, since);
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
          this.atBat.reset();
        }
        break;
      }
    }
  }

  /** The batted ball's trail and landing ring stay up on their own clock; the defence draws the ball itself. */
  private updateBatted() {
    const { hit } = this;
    if (!hit) return;
    const since = this.clock - this.hitAt;
    if (since > Math.min(Math.max(MAX_PLAY, hit.landing * PATH_STEP + LINGER), hit.path.length * PATH_STEP + 0.8)) {
      this.hit = null;
      this.trail.visible = false;
      this.ring.visible = false;
    }
  }
}
