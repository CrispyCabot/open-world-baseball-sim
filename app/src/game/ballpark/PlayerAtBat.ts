import * as THREE from 'three';
import type { Avatar } from '../Avatar.js';
import type { SwingSnapshot } from '../batting/SwingSnapshot.js';
import { playContact } from './ballSounds.js';
import type { BallparkStep } from './BallparkStep.js';
import type { BatPose } from './BatPose.js';
import { BatShape } from './BatShape.js';
import { CONTACT_Z, STANCE, toWorld } from './field.js';
import type { Pitch } from './Pitch.js';
import { PITCH_STEP, pathAt } from './pitching.js';
import { PlayerSwing, swingAtPitch } from './PlayerSwing.js';
import { plateSnapshot } from './plateSnapshot.js';
import { StrikeZoneView } from './StrikeZoneView.js';
import { contactQuality } from './swing.js';
import { ZONE } from './zone.js';

const CATCHER_EYE = new THREE.Vector3(0, 0.95, -1.25);
const ZONE_CENTER = new THREE.Vector3((ZONE.left + ZONE.right) / 2, (ZONE.bottom + ZONE.top) / 2, CONTACT_Z);
const FOCUS = new THREE.Vector3(0.45, 0, -0.4);
const MARKER_LEAD = 0.08;

export const STANCE_PROMPT = 'Aim the bat with the mouse, hold left click to load, let go to swing';

/** Puts the bat in the avatar's hands, swung by pose, and returns where the player stands and the view behind the zone. */
export function holdStance(avatar: Avatar, bat: THREE.Object3D, pose: BatPose): NonNullable<BallparkStep['stance']> {
  if (bat.parent !== avatar.grip) {
    avatar.grip.add(bat);
    bat.position.set(0, 0, 0);
    bat.rotation.set(0, 0, 0);
  }
  avatar.batting(pose);
  return { spot: toWorld(STANCE), heading: -Math.PI / 2, focus: toWorld(FOCUS), view: { from: toWorld(CATCHER_EYE), at: toWorld(ZONE_CENTER) } };
}

/**
 * The player at the plate in batting practice and the practice game alike: the swing, the zone overlay with the
 * aimed bat, power meter and pitch marker, and the snapshot of the last swing. group is in field space.
 */
export class PlayerAtBat {
  readonly group: THREE.Group;
  snapshot: SwingSnapshot | null = null;
  private readonly zone = new StrikeZoneView();
  private readonly swing: PlayerSwing;
  private shape = new BatShape();

  constructor(loadTime: () => number) {
    this.swing = new PlayerSwing(loadTime);
    this.group = this.zone.group;
    this.zone.setBat(this.shape);
  }

  get bat(): BatShape {
    return this.shape;
  }

  setBat(shape: BatShape) {
    this.shape = shape;
    this.zone.setBat(shape);
  }

  get charge(): number | null {
    return this.swing.charge;
  }

  aim(dx: number, dy: number) {
    this.swing.aim(dx, dy);
  }

  centerAim() {
    this.swing.centerAim();
  }

  reset() {
    this.swing.reset();
  }

  hide() {
    this.zone.setVisible(false);
    this.zone.showMarker(null);
  }

  /** One frame of PlayerSwing.update; shown says whether the overlay draws, which is while batting unless given. */
  update(clock: number, batting: boolean, held: boolean, square: (at: number, aim: THREE.Vector2, power: number) => void, shown = batting): BatPose {
    this.zone.setVisible(shown);
    this.zone.setAim(this.swing.aimPoint);
    const pose = this.swing.update(clock, batting, held, square);
    this.zone.setPower(this.swing.charge);
    return pose;
  }

  /** Shows where the pitch crosses just before it gets there; since is seconds from release. */
  markPitch(pitch: Pitch, since: number) {
    if (since >= pitch.crossAt - MARKER_LEAD) this.zone.showMarker(pitch.marker);
  }

  clearMarker() {
    this.zone.showMarker(null);
  }

  /** What a bat that came through square timing seconds after the crossing did to the pitch; freezes the snapshot. */
  meet(pitch: Pitch, timing: number, aim: THREE.Vector2, power: number, strength: number): ReturnType<typeof swingAtPitch> {
    if (!Number.isFinite(pitch.crossAt)) return null;
    const met = swingAtPitch(pitch, timing, aim, power, strength, this.shape);
    const ball = met?.ball ?? pathAt(pitch.path, pitch.crossAt, PITCH_STEP, new THREE.Vector3());
    this.snapshot = plateSnapshot({ ball, aim, timing, power, bat: this.shape }, !!met?.contact);
    if (met?.contact) playContact(contactQuality({ ball, aim, bat: this.shape }), met.contact, power, ball);
    return met;
  }
}
