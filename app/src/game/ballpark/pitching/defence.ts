import * as THREE from 'three';
import { BACKSTOP_Z, CENTRE_FIELD, INFIELD_SCALE, MOUND, feet, fenceReach } from '../field.js';
import { firstBag } from '../fielding/diamond.js';
import { OFF_THE_BAT } from '../fielding/FieldingPlay.js';
import { spotFor } from '../fielding/positions.js';
import { PATH_STEP } from '../flight.js';
import type { HitResult } from '../HitResult.js';
import type { BattedOutcome } from './BattedOutcome.js';
import type { Glove } from './Glove.js';

const REACH = 0.9;
const FOUL_POP = 55;
const CATCH_HEIGHT = 2.2;
const PICK_HEIGHT = 1.1;
const TRANSFER = 0.55;
const THROW_SPEED = 30;
/** Seconds the batter takes to reach first, and the outfield's hang times for extra bases, on a regulation infield; they scale with the one in use. */
const TO_FIRST = 4.1;
const DOUBLE_TIME = 4.2;
const TRIPLE_TIME = 6.5;
const CORNER_ANGLE = 0.52;

/** Nine fielders at their usual spots; the outfield plays back as far as the fence lets it. */
function defence(): Glove[] {
  const infield = (name: string, at: THREE.Vector3, speed = 4.8): Glove => ({ name, at, speed, react: 0.5, outfield: false });
  const depth = CENTRE_FIELD.z * 0.92;
  const corner = (side: number) => new THREE.Vector3(side * Math.sin(CORNER_ANGLE) * depth, 0, Math.cos(CORNER_ANGLE) * depth);
  return [
    infield('the pitcher', new THREE.Vector3(0, 0, MOUND - 0.6), 4),
    infield('the catcher', spotFor('catcher'), 4),
    infield('first', spotFor('firstBase')),
    infield('second', spotFor('secondBase')),
    infield('short', spotFor('shortstop')),
    infield('third', spotFor('thirdBase')),
    { name: 'left field', at: corner(1), speed: 6.5, react: 0.6, outfield: true },
    { name: 'centre field', at: CENTRE_FIELD.clone(), speed: 6.8, react: 0.6, outfield: true },
    { name: 'right field', at: corner(-1), speed: 6.5, react: 0.6, outfield: true },
  ];
}

/** The first fielder to get a glove on the ball along its path: when, where, and whether it was still in the air. */
function firstTouch(result: HitResult, gloves: Glove[]): { glove: Glove; time: number; at: THREE.Vector3; air: boolean } | null {
  for (let n = 1; n < result.path.length; n++) {
    const at = result.path[n];
    if (!at) continue;
    if (Math.hypot(at.x, at.z) > fenceReach(at.x, at.z) - 0.4 || at.z < BACKSTOP_Z + 0.5) continue;
    const air = n < result.landing;
    if (at.y > (air ? CATCH_HEIGHT : PICK_HEIGHT)) continue;
    const time = n * PATH_STEP;
    if (time < OFF_THE_BAT) continue;
    for (const glove of gloves) {
      const run = glove.speed * Math.max(0, time - glove.react);
      if (Math.hypot(at.x - glove.at.x, at.z - glove.at.z) <= REACH + run) return { glove, time, at, air };
    }
  }
  return null;
}

function airOut(result: HitResult): string {
  if (result.launch > 50) return 'Pop out';
  return result.kind === 'fly' ? 'Fly out' : 'Line out';
}

/** Plays a batted ball out against the imagined defence: caught, thrown out at first, or a hit of so many bases. */
export function judgeBattedBall(result: HitResult): BattedOutcome {
  const flight = (result.path.length - 1) * PATH_STEP;
  const landed = result.landing * PATH_STEP;
  if (result.kind === 'homeRun') return { kind: 'homeRun', call: `Home run, ${feet(result.distance)} ft`, at: Math.min(landed, 2.5) };
  const touch = firstTouch(result, defence());
  const foul = result.kind === 'foul';
  if (touch?.air && (!foul || result.launch > FOUL_POP)) {
    const call = foul ? `Foul out to ${touch.glove.name}` : `${airOut(result)} to ${touch.glove.name}`;
    return { kind: 'out', call, at: touch.time };
  }
  if (foul) return { kind: 'foul', call: 'Foul ball', at: Math.min(0.9, flight) };
  if (!touch) return { kind: 'single', call: 'Base hit', at: Math.min(landed + 0.5, 3) };
  const { glove, time, at } = touch;
  if (!glove.outfield) {
    const throwTime = TRANSFER + at.distanceTo(firstBag()) / THROW_SPEED;
    const toFirst = TO_FIRST * INFIELD_SCALE;
    const out = time + throwTime < toFirst;
    return { kind: out ? 'out' : 'single', call: out ? `Ground out to ${glove.name}` : `Infield single to ${glove.name}`, at: Math.min(time + throwTime, toFirst) };
  }
  const deep = Math.hypot(at.x, at.z) > 0.85 * fenceReach(at.x, at.z);
  const kind = time > TRIPLE_TIME * INFIELD_SCALE ? 'triple' : deep || time > DOUBLE_TIME * INFIELD_SCALE ? 'double' : 'single';
  const word = kind === 'triple' ? 'Triple' : kind === 'double' ? 'Double' : 'Single';
  return { kind, call: `${word} to ${glove.name}`, at: Math.min(time, 3) };
}
