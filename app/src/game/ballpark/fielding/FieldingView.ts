import * as THREE from 'three';
import { Avatar } from '../../Avatar.js';
import type { AvatarLook } from '../../AvatarLook.js';
import { createBat } from '../bat.js';
import type { BatPose } from '../BatPose.js';
import { HOME, PITCHER, STANCE } from '../field.js';
import { BALL_RADIUS } from '../flight.js';
import { alongBases } from './diamond.js';
import { DIVE_TIME, THROW_TIME } from './FieldingPlay.js';
import type { FielderState } from './FielderState.js';
import type { PlayState } from './PlayState.js';
import type { RunnerState } from './RunnerState.js';
import { THROW_HEIGHT } from './throws.js';

const ON_TOP = 20;
const FIELDERS: AvatarLook = { skin: '#c58c63', shirt: '#e9e6df', pants: '#9aa0a6', shoes: '#26282b', hair: '#2a1d14' };
const RUNNERS: AvatarLook[] = [
  { skin: '#8d5a3b', shirt: '#2c4a7a', pants: '#d9d4c7', shoes: '#1d1f22', hair: '#1b1410' },
  { skin: '#e0b58f', shirt: '#2c4a7a', pants: '#d9d4c7', shoes: '#1d1f22', hair: '#6b4a2b' },
  { skin: '#b07a52', shirt: '#2c4a7a', pants: '#d9d4c7', shoes: '#1d1f22', hair: '#2a1d14' },
  { skin: '#5e3b27', shirt: '#2c4a7a', pants: '#d9d4c7', shoes: '#1d1f22', hair: '#111111' },
];
const METER_HEIGHT = 1;
const WEAK = new THREE.Color('#6fb39d');
const FULL = new THREE.Color('#f2c14e');

function overlay(color: string, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide });
}

/** How far into a dive a fielder looks, from 0 standing to 1 stretched out, getting back up at the end. */
export function diveAmount(play: PlayState, fielder: FielderState): number {
  if (fielder.diveAt === null) return 0;
  const since = play.clock - fielder.diveAt;
  const left = fielder.readyAt - play.clock;
  return Math.max(0, Math.min(1, since / (DIVE_TIME * 0.6), left / 0.3));
}

export function throwPose(play: PlayState, fielder: FielderState): number | null {
  return fielder.throwAt === null ? null : 0.35 + 0.65 * Math.min(1, (play.clock - fielder.throwAt) / THROW_TIME);
}

/** Draws a fielding play from its PlayState: the bots, the ball, the landing marker and the throw's aim and power. */
export class FieldingView {
  readonly group = new THREE.Group();
  private readonly pitcher = new Avatar(FIELDERS);
  private readonly firstBase = new Avatar(FIELDERS);
  private readonly runners = RUNNERS.map((look) => new Avatar(look));
  private readonly bat = createBat();
  private readonly ball: THREE.Mesh;
  private readonly marker = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1.15, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#f2c14e', fog: false, side: THREE.DoubleSide }),
  );
  private readonly reticle = new THREE.Group();
  private readonly spot = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.75, 28).rotateX(-Math.PI / 2), overlay('#f2c14e', 0.8));
  private readonly meter = new THREE.Group();
  private readonly powerMaterial = overlay(WEAK.getStyle(), 0.95);
  private readonly powerBar = new THREE.Mesh(new THREE.PlaneGeometry(0.07, METER_HEIGHT).translate(0, METER_HEIGHT / 2, 0), this.powerMaterial);
  private readonly last = new Map<Avatar, THREE.Vector3>();
  private readonly scratch = new THREE.Vector3();

  constructor() {
    this.group.position.copy(HOME);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS * 1.5, 12, 8), new THREE.MeshStandardMaterial({ color: '#f7f4ec', roughness: 0.5 }));
    this.ball.castShadow = true;
    this.pitcher.root.position.copy(PITCHER);
    this.pitcher.root.rotation.y = Math.PI;
    this.runners[0]?.grip.add(this.bat);

    const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.42, 28), overlay('#f2c14e', 0.95));
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), overlay('#f7f4ec', 0.95));
    ring.position.y = THROW_HEIGHT;
    dot.position.y = THROW_HEIGHT;
    this.reticle.add(ring, dot, this.spot);

    const track = new THREE.Mesh(new THREE.PlaneGeometry(0.1, METER_HEIGHT + 0.03).translate(0, METER_HEIGHT / 2, 0), overlay('#151614', 0.6));
    this.meter.add(track, this.powerBar);
    for (const mesh of [ring, dot, this.spot, track, this.powerBar]) mesh.renderOrder = ON_TOP;
    this.powerBar.renderOrder = ON_TOP + 1;

    this.group.add(this.pitcher.root, this.firstBase.root, ...this.runners.map((runner) => runner.root), this.ball, this.marker, this.reticle, this.meter);
    this.group.visible = false;
    this.clear();
  }

  setVisible(visible: boolean) {
    this.group.visible = visible;
  }

  /** Back to an empty field between attempts: the bat in the batter's hands and nothing in the air. */
  clear() {
    this.runners[0]?.grip.add(this.bat);
    this.bat.position.set(0, 0, 0);
    this.bat.rotation.set(0, 0, 0);
    this.group.add(this.ball);
    this.ball.visible = false;
    this.marker.visible = false;
    this.reticle.visible = false;
    this.meter.visible = false;
    this.last.clear();
  }

  pitcherPose(t: number | null) {
    this.pitcher.throwing(t);
  }

  showMarker(at: THREE.Vector3 | null) {
    this.marker.visible = at !== null;
    if (at) this.marker.position.set(at.x, 0.04, at.z);
  }

  /** The aimed throw: the reticle over the target and the power meter to the right of the thrower as the throw camera sees it. */
  showAim(from: THREE.Vector3 | null, target: THREE.Vector3, power: number | null) {
    this.reticle.visible = from !== null;
    this.meter.visible = from !== null && power !== null;
    if (!from) return;
    const facing = Math.atan2(from.x - target.x, from.z - target.z);
    this.reticle.position.set(target.x, 0.05, target.z);
    this.reticle.rotation.y = facing;
    const dx = target.x - from.x;
    const dz = target.z - from.z;
    const length = Math.hypot(dx, dz) || 1;
    this.meter.position.set(from.x - (dz / length) * 1.4, 0.75, from.z + (dx / length) * 1.4);
    this.meter.rotation.y = facing;
    const value = power ?? 0;
    this.powerBar.scale.y = Math.max(value, 0.001);
    this.powerMaterial.color.lerpColors(WEAK, FULL, value);
  }

  /** batting is the batter's swing pose while they are still in the box; player is the human fielder's id and avatar. */
  draw(dt: number, play: PlayState, batting: BatPose | null, player: string, playerAvatar: Avatar) {
    this.pitcher.update(dt, 0, false, false);
    const first = play.fielders.find((fielder) => fielder.id === 'firstBase');
    if (first) this.pose(this.firstBase, first.position, first.heading, dt, play, first);
    for (const [index, avatar] of this.runners.entries()) {
      const runner = play.runners.find((candidate) => candidate.base === index);
      avatar.root.visible = !!runner && !runner.scored;
      if (runner && !runner.scored) this.drawRunner(avatar, runner, index === 0 ? batting : null, dt);
    }
    if (!batting && this.bat.parent !== this.group) {
      this.group.add(this.bat);
      this.bat.position.set(0.7, 0.04, -0.6);
      this.bat.rotation.set(0, 2.3, Math.PI / 2);
    }

    const { ball } = play;
    const holder = ball.holder === player ? playerAvatar : ball.holder === 'firstBase' ? this.firstBase : null;
    this.ball.visible = ball.kind !== null || holder !== null;
    if (holder) {
      if (this.ball.parent !== holder.hand) holder.hand.add(this.ball);
      this.ball.position.set(0, 0, 0);
    } else {
      if (this.ball.parent !== this.group) this.group.add(this.ball);
      this.ball.position.copy(ball.position);
    }
  }

  private pose(avatar: Avatar, at: THREE.Vector3, heading: number, dt: number, play: PlayState | null, fielder: FielderState | null) {
    const before = this.last.get(avatar);
    const speed = before && dt > 0 ? Math.hypot(at.x - before.x, at.z - before.z) / dt : 0;
    if (before) before.copy(at);
    else this.last.set(avatar, at.clone());
    avatar.root.position.copy(at);
    avatar.root.rotation.y = heading;
    if (play && fielder) {
      avatar.diving(diveAmount(play, fielder));
      avatar.throwing(throwPose(play, fielder));
    }
    avatar.update(dt, speed, false, false);
  }

  private drawRunner(avatar: Avatar, runner: RunnerState, batting: BatPose | null, dt: number) {
    if (batting) {
      avatar.batting(batting);
      this.pose(avatar, STANCE, -Math.PI / 2, dt, null, null);
      return;
    }
    avatar.batting(null);
    const at = alongBases(runner.along, this.scratch);
    const ahead = alongBases(runner.along + (runner.goal >= runner.along ? 0.5 : -0.5), new THREE.Vector3());
    const moving = Math.abs(runner.goal - runner.along) > 1e-3 && !runner.out;
    const heading = moving ? Math.atan2(ahead.x - at.x, ahead.z - at.z) : Math.atan2(-at.x, -at.z);
    this.pose(avatar, at, heading, dt, null, null);
  }
}
