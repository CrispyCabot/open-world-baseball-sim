import * as THREE from 'three';
import { createBall } from '../ballpark/ballMesh.js';
import { Avatar } from '../Avatar.js';
import type { AvatarLook } from '../AvatarLook.js';
import { createBat } from '../ballpark/bat.js';
import type { BatPose } from '../ballpark/BatPose.js';
import { STANCE } from '../ballpark/field.js';
import { CatchCircle } from '../ballpark/fielding/CatchCircle.js';
import { alongBases, bagPoint } from '../ballpark/fielding/diamond.js';
import { diveAmount, jumpAmount, throwPose } from '../ballpark/fielding/FieldingView.js';
import { PlaySounds } from '../ballpark/fielding/PlaySounds.js';
import type { PlayState } from '../ballpark/fielding/PlayState.js';
import type { RunnerState } from '../ballpark/fielding/RunnerState.js';
import { ThrowSight } from '../ballpark/fielding/ThrowSight.js';
import { BALL_RADIUS } from '../ballpark/flight.js';
import type { BaseRunner } from './BaseRunner.js';
import type { GamePosition } from './GamePosition.js';
import { BATTING_ORDER, GAME_POSITIONS } from './lineup.js';
import { gameSpot, moundLift } from './spots.js';

const SKINS = ['#8d5a3b', '#e0b58f', '#b07a52', '#5e3b27', '#c58c63', '#f1c9a5', '#6f4630', '#d29a6e', '#a06a45'];
const HAIR = ['#1b1410', '#6b4a2b', '#2a1d14', '#111111', '#3b2a1c', '#8a6239', '#1b1410', '#2a1d14', '#4a3320'];
const SHIRTS = ['#a8323a', '#2c4a7a'];
/** The pitch is out of sight once it is past the catcher's glove. */
const CAUGHT_Z = -0.75;

function look(team: number, slot: number): AvatarLook {
  return { skin: SKINS[slot] ?? '#c58c63', shirt: SHIRTS[team] ?? '#2c4a7a', pants: '#d9d4c7', shoes: '#1d1f22', hair: HAIR[slot] ?? '#2a1d14' };
}

function slotOf(position: GamePosition): number {
  return BATTING_ORDER.indexOf(position);
}

/**
 * Draws a practice game: both teams' figures, away in red and home in blue, the fielding side at their positions
 * or wherever the play has them, the batter in the box with a bat, the runners and the ball. The player's own
 * figure is the game's avatar, so their slot is never drawn here. Lives in field space (the game's group sits at home plate).
 */
export class GameView {
  readonly group = new THREE.Group();
  readonly sight = new ThrowSight();
  readonly circle = new CatchCircle();
  private readonly teams = SHIRTS.map((_, team) => Array.from({ length: 9 }, (_, slot) => new Avatar(look(team, slot))));
  private readonly bat = createBat();
  private readonly ball: THREE.Object3D;
  private readonly last = new Map<Avatar, THREE.Vector3>();
  private readonly at = new THREE.Vector3();
  private readonly ahead = new THREE.Vector3();
  private readonly sounds = new PlaySounds();
  private pitcherT: number | null = null;
  /** The player's slot on the home team, whose figure is the game's avatar. */
  player: BaseRunner | null = null;
  /** Kept out of sight while the player bats, so the catcher does not block their view of the pitch. */
  catcherHidden = false;
  /** Lays a bat by the plate when no bot is batting; off where the player's own bat lies there instead. */
  spareBat = true;

  constructor() {
    this.ball = createBall();
    for (const team of this.teams) this.group.add(...team.map((avatar) => avatar.root));
    this.group.add(this.ball, this.bat, this.sight.group, this.circle.group);
    this.group.visible = false;
  }

  setVisible(visible: boolean) {
    this.group.visible = visible;
    if (visible) return;
    this.sight.clear();
    this.circle.update(null);
  }

  /** The bot pitcher's motion, from 0 set to 1 follow-through; null when not throwing. */
  pitcherPose(t: number | null) {
    this.pitcherT = t;
  }

  private avatar(runner: BaseRunner): Avatar | undefined {
    if (this.player && runner.team === this.player.team && runner.slot === this.player.slot) return undefined;
    return this.teams[runner.team]?.[runner.slot];
  }

  /**
   * One frame. play is the play in progress or null between plays; cast is who stands on each base as it starts
   * (the batter first); batting is the bot batter's swing while still in the box, null once they run.
   */
  draw(dt: number, play: PlayState | null, fielding: number, cast: (BaseRunner | null)[], batting: BatPose | null, playerAvatar: Avatar) {
    for (const team of this.teams) for (const avatar of team) avatar.root.visible = false;
    for (const position of GAME_POSITIONS) {
      const avatar = this.avatar({ team: fielding, slot: slotOf(position) });
      if (!avatar || (position === 'catcher' && this.catcherHidden)) continue;
      const fielder = play?.fielders.find((candidate) => candidate.id === position);
      const spot = fielder ? fielder.position : gameSpot(position, this.at);
      const heading = fielder ? fielder.heading : position === 'catcher' ? 0 : Math.atan2(-spot.x, -spot.z);
      this.pose(avatar, spot, heading, dt, position === 'catcher' && (play?.contactAt ?? null) === null);
      avatar.diving(play && fielder ? diveAmount(play, fielder) : 0);
      avatar.reaching(play && fielder ? jumpAmount(play, fielder) : 0);
      avatar.throwing(position === 'pitcher' && this.pitcherT !== null ? this.pitcherT : play && fielder ? throwPose(play, fielder) : null);
    }
    let batter: Avatar | undefined;
    for (const [base, who] of cast.entries()) {
      if (!who) continue;
      const avatar = this.avatar(who);
      if (!avatar) continue;
      const runner = play?.runners.find((candidate) => candidate.base === base);
      if (runner?.scored) continue;
      if (base === 0 && (batting || !runner)) {
        batter = avatar;
        avatar.batting(batting ?? { angle: -1.9, lift: 1 });
        this.pose(avatar, STANCE, -Math.PI / 2, dt);
        continue;
      }
      avatar.batting(null);
      if (runner) this.drawRunner(avatar, runner, dt);
      else this.pose(avatar, bagPoint(base, this.at), Math.atan2(-this.at.x, -this.at.z), dt);
    }
    this.bat.visible = !!batter || this.spareBat;
    if (batter) {
      if (this.bat.parent !== batter.grip) batter.grip.add(this.bat);
      this.bat.position.set(0, 0, 0);
      this.bat.rotation.set(0, 0, 0);
    } else if (this.bat.parent !== this.group) {
      this.group.add(this.bat);
      this.bat.position.set(0.7, 0.04, -0.6);
      this.bat.rotation.set(0, 2.3, Math.PI / 2);
    }
    this.drawBall(play, fielding, playerAvatar);
    this.circle.update(play);
    this.sounds.hear(play);
  }

  private drawBall(play: PlayState | null, fielding: number, playerAvatar: Avatar) {
    const ball = play?.ball;
    const holderId = ball?.holder;
    const holderSlot = holderId ? BATTING_ORDER.indexOf(holderId as GamePosition) : -1;
    const holder =
      holderSlot < 0 ? undefined : this.player && this.player.team === fielding && this.player.slot === holderSlot ? playerAvatar : this.teams[fielding]?.[holderSlot];
    const gone = ball?.kind === 'pitch' && ball.position.z < CAUGHT_Z;
    this.ball.visible = !!ball && (holder !== undefined || (ball.kind !== null && !gone));
    if (holder) {
      if (this.ball.parent !== holder.hand) holder.hand.add(this.ball);
      this.ball.position.set(0, 0, 0);
    } else if (ball) {
      if (this.ball.parent !== this.group) this.group.add(this.ball);
      this.ball.position.copy(ball.position);
    }
  }

  private pose(avatar: Avatar, at: THREE.Vector3, heading: number, dt: number, crouched = false) {
    avatar.root.visible = true;
    const before = this.last.get(avatar);
    const speed = before && dt > 0 ? Math.hypot(at.x - before.x, at.z - before.z) / dt : 0;
    if (before) before.copy(at);
    else this.last.set(avatar, at.clone());
    avatar.root.position.set(at.x, at.y + moundLift(at.x, at.z), at.z);
    avatar.root.rotation.y = heading;
    avatar.update(dt, speed > 20 ? 0 : speed, crouched, false);
  }

  private drawRunner(avatar: Avatar, runner: RunnerState, dt: number) {
    this.at.copy(runner.position);
    alongBases(runner.along + (runner.goal >= runner.along ? 0.5 : -0.5), this.ahead);
    const moving = Math.abs(runner.goal - runner.along) > 1e-3 && !runner.out;
    const heading = moving ? Math.atan2(this.ahead.x - this.at.x, this.ahead.z - this.at.z) : Math.atan2(-this.at.x, -this.at.z);
    this.pose(avatar, this.at, heading, dt);
  }
}
