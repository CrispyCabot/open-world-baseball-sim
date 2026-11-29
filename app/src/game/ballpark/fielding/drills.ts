import * as THREE from 'three';
import { SPRINT_SPEED } from '../../Player.js';
import type { BattedBall } from '../BattedBall.js';
import { CENTER_FIELD, FENCE_HEIGHT, INFIELD_SCALE, SHORTSTOP, fenceReach } from '../field.js';
import { flyBallTo, flyOverWall, groundBall, lineDriveThrough } from './battedBalls.js';
import type { FieldingDrill } from './FieldingDrill.js';
import { CATCH_HEIGHT, gloveOverWall } from './FieldingPlay.js';
import { FLY_BALL_TUNING, GROUND_BALL_TUNING, tune, tuneGeometric } from './tuning.js';
import type { ZoneSpec } from './ZoneSpec.js';

/** Who is on base for attempt n, in a fixed cycle; its length differs from the hit lists so pairings keep changing. */
const BASE_STATES: number[][] = [[], [1], [1, 2], [2], [1, 3], [1, 2, 3], [3], [2, 3]];

export function runnersOn(attempt: number): number[] {
  return BASE_STATES[attempt % BASE_STATES.length] ?? [];
}

/** Across the shortstop's line (-1 toward second to 1 toward third, times the spread), how hard (0 to 1) and launch. */
const GROUNDERS: [number, number, number][] = [
  [0, 0.4, 0],
  [-0.35, 0.7, -2],
  [0.5, 0.2, 1],
  [-0.6, 0.9, -1],
  [0.25, 0.5, 2],
  [1, 1, 0],
  [-0.15, 0.3, 1],
  [-1, 0.8, 0],
  [0.75, 0.6, -1],
];

/**
 * The center fielder's balls: flies landing off the spot (x toward left field, z deeper, times the spread), and
 * base hits through the infield, a line drive landing short or a grounder, off to one side (times the hit spread).
 */
type FlyDrillBall = { kind: 'fly'; x: number; z: number; launch: number } | { kind: 'line' | 'grounder'; side: number };

const FLIES: FlyDrillBall[] = [
  { kind: 'fly', x: 0, z: -0.5, launch: 0 },
  { kind: 'fly', x: 0.6, z: 0.35, launch: 2 },
  { kind: 'line', side: -0.7 },
  { kind: 'fly', x: -0.75, z: -0.15, launch: -2 },
  { kind: 'fly', x: 0.2, z: 0.75, launch: 1 },
  { kind: 'grounder', side: 0.5 },
  { kind: 'fly', x: -0.4, z: -0.85, launch: 3 },
  { kind: 'fly', x: 0.9, z: -0.25, launch: -1 },
  { kind: 'line', side: 0.9 },
  { kind: 'grounder', side: -0.6 },
];

/** The shortstop's line drives in turn: over the head to jump for, or to one side (times the dive reach) to dive for. */
type LineDrive = { catch: 'jump' } | { catch: 'dive'; side: number };

const LINE_DRIVES: LineDrive[] = [{ catch: 'jump' }, { catch: 'dive', side: 1 }, { catch: 'jump' }, { catch: 'dive', side: -1 }, { catch: 'dive', side: 0.8 }];
const DIVE_LINE_HEIGHT = 1;

/** Where along the wall, from straight back, each ball to rob goes over, times the wall spread. */
const ROBBERIES = [0.2, -0.8, 1, -0.4, 0.6, -1];
const REACTION = 1;
/** Roughly how far the ball drops from the wall to the furthest a glove reaches over it. */
const WALL_DROP = 0.3;
const MAX_WALL_LAUNCH = 55;

const LINE_DRIVE_LAUNCH = 15;
/** Where the base hits are aimed, as a share of how deep center field plays, so a bigger park plays the same. */
const LINE_DRIVE_REACH = 34 / 54;
const GROUNDER_REACH = 60 / 54;

function pick<T>(list: T[], n: number): T {
  const item = list[n % list.length];
  if (item === undefined) throw new Error('Empty drill list');
  return item;
}

/**
 * Which of the drill's occasional special balls attempt n is, or null for an ordinary one: at `rate` per attempt,
 * spread evenly so the same difficulty always gives the same sequence.
 */
function special(n: number, rate: number): number | null {
  const count = Math.floor((n + 1) * rate);
  return count > Math.floor(n * rate) ? count - 1 : null;
}

const SHORTSTOP_LINE = new THREE.Vector3(SHORTSTOP.z, 0, -SHORTSTOP.x).normalize();

function lineDrive(k: number, start: THREE.Vector3, difficulty: number): BattedBall {
  const drive = pick(LINE_DRIVES, k);
  const speed = tune(GROUND_BALL_TUNING.lineDriveSpeed, difficulty);
  if (drive.catch === 'jump') return lineDriveThrough(start, SHORTSTOP, tune(GROUND_BALL_TUNING.overHead, difficulty), speed);
  const through = SHORTSTOP.clone().addScaledVector(SHORTSTOP_LINE, drive.side * tune(GROUND_BALL_TUNING.diveReach, difficulty));
  return lineDriveThrough(start, through, DIVE_LINE_HEIGHT, speed);
}

/**
 * A fly over the wall between the lowest a standing glove there misses and the peak of a jump there, launched high
 * enough to give the fielder time to get to the wall.
 */
function robbery(k: number, start: THREE.Vector3, difficulty: number): BattedBall {
  const straight = Math.atan2(CENTER_FIELD.x, CENTER_FIELD.z);
  const deep = fenceReach(Math.sin(straight), Math.cos(straight));
  const yaw = straight + (pick(ROBBERIES, k) * tune(FLY_BALL_TUNING.wallSpread, difficulty)) / deep;
  const reach = fenceReach(Math.sin(yaw), Math.cos(yaw));
  const wall = new THREE.Vector3(Math.sin(yaw) * reach, 0, Math.cos(yaw) * reach);
  const needed = wall.distanceTo(CENTER_FIELD) / SPRINT_SPEED + REACTION;
  const missed = Math.max(FENCE_HEIGHT, CATCH_HEIGHT) + WALL_DROP;
  const peak = FENCE_HEIGHT + gloveOverWall() + WALL_DROP;
  const height = THREE.MathUtils.lerp(missed, peak, tune(FLY_BALL_TUNING.overWall, difficulty));
  let launch = tune(FLY_BALL_TUNING.wallLaunch, difficulty);
  let shot = flyOverWall(start, yaw, height, launch);
  while (shot.seconds < needed && launch < MAX_WALL_LAUNCH) {
    launch += 2;
    shot = flyOverWall(start, yaw, height, launch);
  }
  return shot.ball;
}

export const GROUND_BALL_DRILL: FieldingDrill = {
  kind: 'groundBalls',
  ball: 'ground ball',
  position: 'shortstop',
  spot: SHORTSTOP,
  bots: ['firstBase', 'secondBase', 'thirdBase', 'catcher'],
  hit(n, start, difficulty) {
    const drive = special(n, tune(GROUND_BALL_TUNING.lineDrives, difficulty));
    if (drive !== null) return lineDrive(drive, start, difficulty);
    const [across, hardness, launch] = pick(GROUNDERS, n);
    const offset = across * tune(GROUND_BALL_TUNING.spread, difficulty) * INFIELD_SCALE;
    const speed = THREE.MathUtils.lerp(tune(GROUND_BALL_TUNING.softest, difficulty), tune(GROUND_BALL_TUNING.hardest, difficulty), hardness);
    return groundBall(start, SHORTSTOP.clone().addScaledVector(SHORTSTOP_LINE, offset), speed, launch);
  },
  zone: () => null,
};

/** The catch circle round a fly's landing at a fly ball difficulty, used by the drill and the practice game alike. */
export function flyBallZone(difficulty: number): ZoneSpec {
  return {
    radius: tuneGeometric(FLY_BALL_TUNING.circle, difficulty),
    delay: tune(FLY_BALL_TUNING.circleDelay, difficulty),
    reach: tune(FLY_BALL_TUNING.bodyReach, difficulty),
  };
}

export const FLY_BALL_DRILL: FieldingDrill = {
  kind: 'flyBalls',
  ball: 'fly ball',
  position: 'centerField',
  spot: CENTER_FIELD,
  bots: ['firstBase', 'secondBase', 'shortstop', 'thirdBase', 'catcher'],
  hit(n, start, difficulty) {
    const rob = special(n, tune(FLY_BALL_TUNING.robberies, difficulty));
    if (rob !== null) return robbery(rob, start, difficulty);
    const ball = pick(FLIES, n);
    if (ball.kind === 'fly') {
      const spread = tune(FLY_BALL_TUNING.spread, difficulty);
      const landing = CENTER_FIELD.clone().add(new THREE.Vector3(ball.x * spread, 0, ball.z * spread));
      return flyBallTo(start, landing, tune(FLY_BALL_TUNING.launch, difficulty) + ball.launch);
    }
    const side = ball.side * tune(FLY_BALL_TUNING.hitSpread, difficulty);
    const depth = CENTER_FIELD.z;
    if (ball.kind === 'line') return flyBallTo(start, new THREE.Vector3(side, 0, LINE_DRIVE_REACH * depth + Math.abs(ball.side) * 2), LINE_DRIVE_LAUNCH);
    return groundBall(start, new THREE.Vector3(side * 1.2, 0, GROUNDER_REACH * depth), 44, 2);
  },
  zone(n, difficulty) {
    if (special(n, tune(FLY_BALL_TUNING.robberies, difficulty)) !== null || pick(FLIES, n).kind !== 'fly') return null;
    return flyBallZone(difficulty);
  },
};
