import * as THREE from 'three';
import { Avatar } from '../../Avatar.js';
import type { AvatarLook } from '../../AvatarLook.js';
import { diveAmount as leapDive, jumpAmount as leapReach } from '../../onFoot/leaps.js';
import { createBat } from '../bat.js';
import type { BatPose } from '../BatPose.js';
import { HOME, PITCHER, STANCE } from '../field.js';
import { BALL_RADIUS } from '../flight.js';
import { alongBases } from './diamond.js';
import { THROW_TIME } from './FieldingPlay.js';
import type { FielderState } from './FielderState.js';
import type { PlayState } from './PlayState.js';
import type { RunnerState } from './RunnerState.js';
import { ThrowSight } from './ThrowSight.js';

const FIELDERS: AvatarLook = { skin: '#c58c63', shirt: '#e9e6df', pants: '#9aa0a6', shoes: '#26282b', hair: '#2a1d14' };
const RUNNERS: AvatarLook[] = [
  { skin: '#8d5a3b', shirt: '#2c4a7a', pants: '#d9d4c7', shoes: '#1d1f22', hair: '#1b1410' },
  { skin: '#e0b58f', shirt: '#2c4a7a', pants: '#d9d4c7', shoes: '#1d1f22', hair: '#6b4a2b' },
  { skin: '#b07a52', shirt: '#2c4a7a', pants: '#d9d4c7', shoes: '#1d1f22', hair: '#2a1d14' },
  { skin: '#5e3b27', shirt: '#2c4a7a', pants: '#d9d4c7', shoes: '#1d1f22', hair: '#111111' },
];
const ZONE_EDGE = 0.06;

export function diveAmount(play: PlayState, fielder: FielderState): number {
  return leapDive(fielder, play.clock);
}

/** The glove goes over the head for the whole of a jump. */
export function jumpAmount(play: PlayState, fielder: FielderState): number {
  return leapReach(fielder, play.clock);
}

export function throwPose(play: PlayState, fielder: FielderState): number | null {
  return fielder.throwAt === null ? null : 0.35 + 0.65 * Math.min(1, (play.clock - fielder.throwAt) / THROW_TIME);
}

/**
 * Draws a fielding play from its PlayState: every bot fielder, the runners, the ball, the catch circle, and for
 * the thrower the sight along the throw and its power, or the rings under the fielders an automatic throw can pick.
 */
export class FieldingView {
  readonly group = new THREE.Group();
  private readonly pitcher = new Avatar(FIELDERS);
  private readonly fielders = new Map<string, Avatar>();
  private readonly runners = RUNNERS.map((look) => new Avatar(look));
  private readonly bat = createBat();
  private readonly ball: THREE.Mesh;
  private readonly zone = new THREE.Group();
  private readonly zoneMaterial = new THREE.MeshBasicMaterial({ color: '#f2c14e', fog: false, side: THREE.DoubleSide });
  private zoneRadius = -1;
  private readonly sight = new ThrowSight();
  private readonly last = new Map<Avatar, THREE.Vector3>();
  private readonly scratch = new THREE.Vector3();

  constructor() {
    this.group.position.copy(HOME);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS * 1.5, 12, 8), new THREE.MeshStandardMaterial({ color: '#f7f4ec', roughness: 0.5 }));
    this.ball.castShadow = true;
    this.pitcher.root.rotation.y = Math.PI;
    this.runners[0]?.grip.add(this.bat);

    this.group.add(this.pitcher.root, ...this.runners.map((runner) => runner.root), this.ball, this.zone, this.sight.group);
    this.group.visible = false;
    this.clear();
  }

  setVisible(visible: boolean) {
    this.group.visible = visible;
  }

  /** The bots for a drill, by fielder id; the player's own figure is the game's avatar. */
  setFielders(ids: readonly string[]) {
    for (const [id, avatar] of this.fielders) {
      if (ids.includes(id)) continue;
      this.group.remove(avatar.root);
      this.fielders.delete(id);
    }
    for (const id of ids) {
      if (this.fielders.has(id)) continue;
      const avatar = new Avatar(FIELDERS);
      this.fielders.set(id, avatar);
      this.group.add(avatar.root);
    }
  }

  /** Back to an empty field between attempts: the bat in the batter's hands and nothing in the air. */
  clear() {
    this.pitcher.root.position.copy(PITCHER);
    this.runners[0]?.grip.add(this.bat);
    this.bat.position.set(0, 0, 0);
    this.bat.rotation.set(0, 0, 0);
    this.group.add(this.ball);
    this.ball.visible = false;
    this.zone.visible = false;
    this.sight.clear();
    this.last.clear();
  }

  pitcherPose(t: number | null) {
    this.pitcher.throwing(t);
  }

  /** The catch circle on the ground: an outline that thickens into a solid disc as it shrinks toward the ball's size. */
  showZone(at: THREE.Vector3 | null, radius = 1) {
    this.zone.visible = at !== null;
    if (!at) return;
    this.zone.position.set(at.x, 0.04, at.z);
    if (radius === this.zoneRadius) return;
    this.zoneRadius = radius;
    for (const child of [...this.zone.children]) {
      this.zone.remove(child);
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    }
    const inner = Math.max(0, radius - Math.max(ZONE_EDGE, radius * 0.12));
    this.zone.add(new THREE.Mesh(new THREE.RingGeometry(inner, radius, 48).rotateX(-Math.PI / 2), this.zoneMaterial));
  }

  showSight(from: THREE.Vector3 | null, at: THREE.Vector3, power: number | null) {
    this.sight.showSight(from, at, power);
  }

  showTargets(fielders: readonly FielderState[], pointed: string | null) {
    this.sight.showTargets(fielders, pointed);
  }

  /** batting is the batter's swing pose while they are still in the box; player is the human fielder's id and avatar. */
  draw(dt: number, play: PlayState, batting: BatPose | null, player: string, playerAvatar: Avatar) {
    this.pitcher.update(dt, 0, false, false);
    for (const fielder of play.fielders) {
      const avatar = this.fielders.get(fielder.id);
      if (!avatar || fielder.id === player) continue;
      const crouched = fielder.id === 'catcher' && play.contactAt === null;
      this.pose(avatar, fielder.position, fielder.heading, dt, crouched);
      avatar.diving(diveAmount(play, fielder));
      avatar.reaching(jumpAmount(play, fielder));
      avatar.throwing(throwPose(play, fielder));
    }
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
    const holder = ball.holder === player ? playerAvatar : ball.holder ? this.fielders.get(ball.holder) : undefined;
    this.ball.visible = ball.kind !== null || holder !== undefined;
    if (holder) {
      if (this.ball.parent !== holder.hand) holder.hand.add(this.ball);
      this.ball.position.set(0, 0, 0);
    } else {
      if (this.ball.parent !== this.group) this.group.add(this.ball);
      this.ball.position.copy(ball.position);
    }
  }

  private pose(avatar: Avatar, at: THREE.Vector3, heading: number, dt: number, crouched = false) {
    const before = this.last.get(avatar);
    const speed = before && dt > 0 ? Math.hypot(at.x - before.x, at.z - before.z) / dt : 0;
    if (before) before.copy(at);
    else this.last.set(avatar, at.clone());
    avatar.root.position.copy(at);
    avatar.root.rotation.y = heading;
    avatar.update(dt, speed, crouched, false);
  }

  private drawRunner(avatar: Avatar, runner: RunnerState, batting: BatPose | null, dt: number) {
    if (batting) {
      avatar.batting(batting);
      this.pose(avatar, STANCE, -Math.PI / 2, dt);
      return;
    }
    avatar.batting(null);
    const at = alongBases(runner.along, this.scratch);
    const ahead = alongBases(runner.along + (runner.goal >= runner.along ? 0.5 : -0.5), new THREE.Vector3());
    const moving = Math.abs(runner.goal - runner.along) > 1e-3 && !runner.out;
    const heading = moving ? Math.atan2(ahead.x - at.x, ahead.z - at.z) : Math.atan2(-at.x, -at.z);
    this.pose(avatar, at, heading, dt);
  }
}
