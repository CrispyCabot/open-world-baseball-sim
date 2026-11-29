import * as THREE from 'three';
import { SPRINT_SPEED } from '../Player.js';
import { BACKSTOP_Z, BASE_PATH, fenceReach } from '../ballpark/field.js';
import type { BallState } from '../ballpark/fielding/BallState.js';
import { bagPoint } from '../ballpark/fielding/diamond.js';
import type { FielderState } from '../ballpark/fielding/FielderState.js';
import { OFF_THE_BAT } from '../ballpark/fielding/FieldingPlay.js';
import type { PlayState } from '../ballpark/fielding/PlayState.js';
import { coverSpot } from '../ballpark/fielding/positions.js';
import { runSpeedFactor } from '../stats/effects.js';
import { RELAY_REACH } from './bases.js';
import type { GamePosition } from './GamePosition.js';
import { isGamePosition } from './lineup.js';
import { gameSpot } from './spots.js';

/** The player's read off the bat, and the share of their sprint the plan counts on for them. */
const REACT = 0.25;
const PACE = 0.92;
/** How fast bots go after the ball and how long they take to read it, as pitching practice's imagined defence plays. */
const CHASE: Record<GamePosition, { speed: number; react: number }> = {
  pitcher: { speed: 4, react: 0.5 },
  catcher: { speed: 4, react: 0.5 },
  firstBase: { speed: 4.8, react: 0.5 },
  secondBase: { speed: 4.8, react: 0.5 },
  thirdBase: { speed: 4.8, react: 0.5 },
  shortstop: { speed: 4.8, react: 0.5 },
  leftField: { speed: 6.5, react: 0.6 },
  centreField: { speed: 6.8, react: 0.6 },
  rightField: { speed: 6.5, react: 0.6 },
};
const CATCH_TOP = 2.3;
const PICK_TOP = 1;
/** A backup only goes for the ball this long after the fielder in front of them should have had it. */
const BACKUP_AFTER = 0.6;
/** A throw nobody caught is loose this long after it lands. */
const LOOSE_AFTER = 0.3;
const BACK_UP = 7;
const SIDE_REACH = 15;
const STRETCH = 1.2;
const REACHABLE = 2.4;

/** Who covers each base, in order of preference; the first who is not going for the ball takes it. */
const COVERS: [number, (side: number) => GamePosition[]][] = [
  [1, () => ['firstBase', 'pitcher', 'secondBase']],
  [2, (side) => (side > 0 ? ['secondBase', 'shortstop'] : ['shortstop', 'secondBase'])],
  [3, () => ['thirdBase', 'shortstop', 'pitcher']],
  [4, () => ['catcher', 'pitcher']],
];
const OUTFIELD: readonly string[] = ['leftField', 'centreField', 'rightField'];
const MIDDLE: readonly GamePosition[] = ['shortstop', 'secondBase'];

function sprint(fielder: FielderState): number {
  return SPRINT_SPEED * runSpeedFactor(fielder.stats.speed);
}

/** A bot's pace after the ball, as a share of its sprint. */
export function chasePace(position: GamePosition, fielder: FielderState): number {
  return Math.min(1, (CHASE[position].speed * fielder.range) / sprint(fielder));
}

/** Seconds after contact before a bot at this position moves for the ball. */
export function chaseReact(position: GamePosition, fielder: FielderState): number {
  return CHASE[position].react / fielder.range;
}

function inPlay(point: THREE.Vector3): boolean {
  return point.z > BACKSTOP_Z + 0.6 && Math.hypot(point.x, point.z) < fenceReach(point.x, point.z) - 0.6;
}

/** Which points of each ball path are in play, worked out once per path since every bot asks every frame. */
const IN_PLAY = new WeakMap<readonly THREE.Vector3[], boolean[]>();

function inPlayAt(ball: BallState, n: number): boolean {
  let marks = IN_PLAY.get(ball.path);
  if (!marks) {
    marks = ball.path.map(inPlay);
    IN_PLAY.set(ball.path, marks);
  }
  return marks[n] ?? false;
}

/** The first point on the ball's path, at least `after` seconds from now, where the fielder can glove it in the air or off the ground; its index, or -1. */
function intercept(ball: BallState, fielder: FielderState, now: number, react: number, speed: number, after = 0): number {
  const from = Math.max(1, Math.ceil((now - ball.startAt) / ball.step));
  for (let n = from; n < ball.path.length; n++) {
    const point = ball.path[n];
    if (!point || !inPlayAt(ball, n) || (ball.kind === 'batted' && n * ball.step < OFF_THE_BAT)) continue;
    const t = ball.startAt + n * ball.step - now;
    if (t < after) continue;
    if (point.y > (n < ball.landing ? CATCH_TOP : PICK_TOP)) continue;
    if (Math.hypot(point.x - fielder.position.x, point.z - fielder.position.z) <= fielder.reach * 0.8 + speed * Math.max(0, t - react)) return n;
  }
  return -1;
}

/** Where the ball ends up inside the field: where it stops, or where it leaves the field of play. */
function lastInPlay(ball: BallState, into: THREE.Vector3): THREE.Vector3 {
  for (let n = ball.path.length - 1; n >= 0; n--) {
    const point = ball.path[n];
    if (point && inPlayAt(ball, n)) return into.set(point.x, 0, point.z);
  }
  return into.set(0, 0, 0);
}

/** Which side of the field the batted ball is going: + toward third, - toward first. */
function ballSide(ball: BallState): number {
  const reach = SIDE_REACH * (BASE_PATH / 27.432);
  const out = ball.path.find((point) => Math.hypot(point.x, point.z) > reach) ?? ball.path[ball.path.length - 1];
  return out?.x ?? 0;
}

/**
 * The fielding team's shared plan for one play, worked out from the play alone: the fielder who gets to the ball
 * first goes for it, the rest cover bases or back up, and whoever is nearest chases a loose throw.
 */
export class Defence {
  private planned = -1;
  private clock = -1;
  private chaser: string | null = null;
  private backup: string | null = null;
  private backupFrom = 0;
  private readonly covers = new Map<string, number>();
  private relay: string | null = null;
  private readonly relaySpot = new THREE.Vector3();
  private readonly backups = new Map<string, THREE.Vector3>();
  private readonly chase = new THREE.Vector3();
  private readonly behind = new THREE.Vector3();

  /** True while this fielder is going after the ball rather than covering or backing up. */
  chasing(id: string): boolean {
    return id === this.chaser || id === this.backup;
  }

  /** The middle infielder out between a ball in the deep outfield and second base, who takes a long throw in and relays it; null when there is none. */
  get cutoff(): string | null {
    return this.relay;
  }

  /** Who went for the batted ball at contact, for telling whether the player was in the play. */
  firstChaser: string | null = null;

  constructor(private readonly player: string | null) {}

  update(play: PlayState) {
    if (play.clock === this.clock) return;
    this.clock = play.clock;
    const { ball } = play;
    if (play.contactAt === null || ball.holder) {
      this.chaser = null;
      this.backup = null;
      return;
    }
    if (ball.kind === 'batted' && this.planned !== ball.startAt) this.plan(play);
    if (ball.kind === 'thrown' && this.planned !== ball.startAt && play.clock > ball.startAt + ball.landing * ball.step + LOOSE_AFTER) this.loose(play);
    this.pursue(play);
  }

  /** Where a bot should be going right now, and whether to sprint there. */
  goal(play: PlayState, self: FielderState, position: GamePosition, into: THREE.Vector3): boolean {
    if (play.contactAt === null) {
      gameSpot(position, into);
      return false;
    }
    if (self.id === this.chaser && !play.ball.holder) {
      into.copy(this.chase);
      return true;
    }
    if (self.id === this.backup && !play.ball.holder) {
      into.copy(this.behind);
      return true;
    }
    const base = this.covers.get(self.id);
    if (base !== undefined) {
      into.copy(coverSpot(base));
      if (play.ball.kind === 'thrown' && !play.ball.holder && play.ball.thrower !== self.id) this.meetThrow(play, into);
      return true;
    }
    if (self.id === this.relay) {
      into.copy(this.relaySpot);
      return true;
    }
    const back = this.backups.get(self.id);
    if (back) {
      into.copy(back);
      return true;
    }
    gameSpot(position, into);
    return false;
  }

  private plan(play: PlayState) {
    const { ball } = play;
    this.planned = ball.startAt;
    const best = this.best(play, play.fielders, 0);
    this.chaser = best?.fielder.id ?? this.nearestToRest(play)?.id ?? null;
    const point = best ? ball.path[best.index] : undefined;
    if (point) this.chase.set(point.x, 0, point.z);
    else lastInPlay(ball, this.chase);
    this.firstChaser = this.chaser;
    this.backup = null;
    if (this.chaser !== null && this.chaser === this.player) {
      const bots = play.fielders.filter((fielder) => fielder.id !== this.player);
      this.backupFrom = (best ? best.time : 0) + BACKUP_AFTER;
      this.backup = this.best(play, bots, this.backupFrom)?.fielder.id ?? null;
    }
    this.assignCovers(play, ballSide(ball));
  }

  /** A throw got past everyone: the nearest bot goes and gets it. */
  private loose(play: PlayState) {
    this.planned = play.ball.startAt;
    const bots = play.fielders.filter((fielder) => fielder.id !== this.player);
    this.chaser = this.best(play, bots, 0, true)?.fielder.id ?? this.nearestToRest(play)?.id ?? null;
    this.backup = null;
  }

  /** How fast a fielder gets after the ball and how much of their read is still to come; a loose ball has been read already. */
  private pace(play: PlayState, fielder: FielderState, loose = false): { react: number; speed: number } {
    if (fielder.id === this.player) return { react: Math.max(0, REACT - (play.clock - (play.contactAt ?? play.clock))), speed: sprint(fielder) * PACE };
    const position = isGamePosition(fielder.id) ? fielder.id : 'catcher';
    const react = loose ? 0 : Math.max(0, chaseReact(position, fielder) - (play.clock - (play.contactAt ?? play.clock)));
    return { react, speed: sprint(fielder) * chasePace(position, fielder) };
  }

  private best(play: PlayState, fielders: readonly FielderState[], after: number, loose = false): { fielder: FielderState; time: number; index: number } | null {
    const { ball } = play;
    let best: { fielder: FielderState; time: number; index: number } | null = null;
    for (const fielder of fielders) {
      const { react, speed } = this.pace(play, fielder, loose);
      const n = intercept(ball, fielder, play.clock, react, speed, after - (play.clock - ball.startAt));
      if (n < 0) continue;
      const time = n * ball.step;
      if (!best || time < best.time) best = { fielder, time, index: n };
    }
    return best;
  }

  private nearestToRest(play: PlayState): FielderState | undefined {
    const rest = lastInPlay(play.ball, new THREE.Vector3());
    let nearest: FielderState | undefined;
    let distance = Infinity;
    for (const fielder of play.fielders) {
      if (fielder.id === this.player) continue;
      const d = Math.hypot(fielder.position.x - rest.x, fielder.position.z - rest.z);
      if (d < distance) {
        distance = d;
        nearest = fielder;
      }
    }
    return nearest;
  }

  /** The chaser and any backup head for the first point of the path they can still reach; once there is none, for where the ball comes to rest. */
  private pursue(play: PlayState) {
    const { ball } = play;
    if (ball.kind !== 'batted' && !(ball.kind === 'thrown' && this.planned === ball.startAt)) return;
    const chaser = this.chaser ? play.fielders.find((fielder) => fielder.id === this.chaser) : undefined;
    const loose = ball.kind === 'thrown';
    if (chaser) {
      const { react, speed } = this.pace(play, chaser, loose);
      const n = intercept(ball, chaser, play.clock, react, speed);
      if (n >= 0 && ball.path[n]) this.chase.set(ball.path[n].x, 0, ball.path[n].z);
      else if (chaser.id !== this.player) {
        const others = play.fielders.filter((fielder) => fielder.id !== this.player);
        const next = this.best(play, others, 0, loose);
        if (next && next.fielder.id !== chaser.id) this.chaser = next.fielder.id;
        else lastInPlay(ball, this.chase);
      }
    }
    const backup = this.backup ? play.fielders.find((fielder) => fielder.id === this.backup) : undefined;
    if (backup) {
      const { react, speed } = this.pace(play, backup, loose);
      const n = intercept(ball, backup, play.clock, react, speed, this.backupFrom - (play.clock - ball.startAt));
      const point = n >= 0 ? ball.path[n] : undefined;
      if (point) this.behind.set(point.x, 0, point.z);
      else lastInPlay(ball, this.behind);
    }
  }

  private assignCovers(play: PlayState, side: number) {
    this.covers.clear();
    this.backups.clear();
    this.relay = null;
    const taken = new Set<string>([this.chaser ?? '', this.backup ?? '']);
    for (const [base, order] of COVERS) {
      const who = order(side).find((position) => !taken.has(position) && play.fielders.some((fielder) => fielder.id === position));
      if (!who) continue;
      this.covers.set(who, base);
      taken.add(who);
    }
    const out = this.chase.clone();
    if (Math.hypot(out.x, out.z) < 1.3 * BASE_PATH) {
      lastInPlay(play.ball, out);
      if (Math.hypot(out.x, out.z) < 1.3 * BASE_PATH) return;
    }
    this.placeCutoff(play, out, taken);
    const length = out.length() || 1;
    out.multiplyScalar((length + BACK_UP) / length);
    const limit = fenceReach(out.x, out.z) - 2;
    if (out.length() > limit) out.setLength(limit);
    for (const id of OUTFIELD) if (!taken.has(id)) this.backups.set(id, out.clone());
  }

  /** When the ball is too far out for one throw to second, the free middle infielder goes halfway out to relay it. */
  private placeCutoff(play: PlayState, ball: THREE.Vector3, taken: Set<string>) {
    const second = bagPoint(2, this.relaySpot);
    if (Math.hypot(ball.x - second.x, ball.z - second.z) <= RELAY_REACH) return;
    const who = MIDDLE.find((position) => !taken.has(position) && position !== this.player && play.fielders.some((fielder) => fielder.id === position));
    if (!who) return;
    this.relay = who;
    taken.add(who);
    this.relaySpot.lerp(ball, 0.5).setY(0);
  }

  /** Slides along the bag toward where a throw comes in low enough to catch, never further than a stretch. */
  private meetThrow(play: PlayState, cover: THREE.Vector3) {
    const { ball } = play;
    const from = Math.max(0, Math.floor((play.clock - ball.startAt) / ball.step));
    let best = Infinity;
    const meet = new THREE.Vector3().copy(cover);
    for (let n = from; n < ball.path.length; n++) {
      const point = ball.path[n];
      if (!point || point.y > REACHABLE) continue;
      const distance = Math.hypot(point.x - cover.x, point.z - cover.z);
      if (distance < best) {
        best = distance;
        meet.set(point.x, 0, point.z);
      }
    }
    const shift = meet.sub(cover);
    if (shift.length() > STRETCH) shift.setLength(STRETCH);
    cover.add(shift);
  }
}
