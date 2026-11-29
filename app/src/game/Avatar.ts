import type { Appearance, FacialHair, HairStyle } from '@owbs/shared';
import * as THREE from 'three';
import { AVATAR_BONES, type AvatarBone } from './avatar/AvatarBone.js';
import { AVATAR_REGIONS, type AvatarRegion } from './avatar/AvatarRegion.js';
import { FOREARM, HIP_SPREAD, SHOULDER_HEIGHT, SHOULDER_SPREAD, THIGH, UPPER_ARM, bodyParts } from './avatar/body.js';
import { styleParts } from './avatar/hair.js';
import { paintRegions, skinParts } from './avatar/skinned.js';
import type { AvatarLook } from './AvatarLook.js';

const STAND_HIPS = 0.95;
const CROUCH_HIPS = 0.55;
/** Hip height lying on a 0.5 m bench, so the back rests on it. */
const BENCH_HIPS = 0.64;
const EYE = '#1d1712';
const SOLE = new THREE.Color('#2a2826');

const DEFAULT_LOOK: AvatarLook = { skin: '#d9a982', shirt: '#2f8f83', pants: '#2c3440', shoes: '#efeae0', hair: '#3b2a1e' };

function joint(parent: THREE.Object3D, x: number, y: number, z = 0): THREE.Bone {
  const pivot = new THREE.Bone();
  pivot.position.set(x, y, z);
  parent.add(pivot);
  return pivot;
}

class Leg {
  readonly hip: THREE.Bone;
  readonly knee: THREE.Bone;

  constructor(parent: THREE.Object3D, side: number) {
    this.hip = joint(parent, side * HIP_SPREAD, 0);
    this.knee = joint(this.hip, 0, -THIGH);
  }

  pose(hip: number, knee: number) {
    this.hip.rotation.x = hip;
    this.knee.rotation.x = knee;
  }
}

class Arm {
  readonly shoulder: THREE.Bone;
  readonly elbow: THREE.Bone;

  constructor(parent: THREE.Object3D, side: number) {
    this.shoulder = joint(parent, side * SHOULDER_SPREAD, SHOULDER_HEIGHT);
    this.elbow = joint(this.shoulder, 0, -UPPER_ARM);
  }

  pose(swing: number, spread: number, bend: number) {
    this.shoulder.rotation.set(swing, 0, spread);
    this.elbow.rotation.set(bend, 0, 0);
  }

  /** Lying on the back: the upper arm leans out sideways by spread and the forearm stands straight up. */
  press(spread: number) {
    this.shoulder.rotation.set(-Math.PI / 2, 0, spread);
    this.elbow.rotation.set(0, 0, -spread);
  }
}

/** Height of the hands above the ground on the bench at a lift, for putting the bar in them. */
export function benchHands(lift: number): number {
  return BENCH_HIPS + UPPER_ARM * Math.cos(0.15 + 1.1 * (1 - lift)) + FOREARM;
}

function regionColors(look: AvatarLook): Record<AvatarRegion, THREE.Color> {
  const colors = {} as Record<AvatarRegion, THREE.Color>;
  for (const region of AVATAR_REGIONS) colors[region] = new THREE.Color();
  colors.cap.set('#1f3b73');
  colors.eye.set(EYE);
  recolor(colors, look);
  return colors;
}

function recolor(colors: Record<AvatarRegion, THREE.Color>, look: AvatarLook) {
  colors.skin.set(look.skin);
  colors.shirt.set(look.shirt);
  colors.collar.set(look.shirt).multiplyScalar(0.78);
  colors.pants.set(look.pants);
  colors.shoes.set(look.shoes);
  colors.sole.set(look.shoes).lerp(SOLE, 0.6);
  colors.hair.set(look.hair);
  colors.stubble.set(look.hair).lerp(colors.skin, 0.45);
  colors.lip.set(look.skin).multiplyScalar(0.72).lerp(new THREE.Color('#9c4a44'), 0.25);
}

/**
 * A rounded figure that faces +Z with its origin between the feet: one skinned mesh over a jointed skeleton, painted
 * with vertex colours, so each figure is a single draw call however it is posed or dressed.
 */
export class Avatar {
  readonly root = new THREE.Group();
  private readonly hips = new THREE.Bone();
  private readonly torso = new THREE.Bone();
  private readonly legs: [Leg, Leg];
  private readonly arms: [Arm, Arm];
  private phase = 0;
  private crouch = 0;
  private air = 0;
  private move = 0;
  private time = 0;
  private speed = 0;
  /** Where a carried prop goes: the right hand, pointing down and a little forward. */
  readonly hand = new THREE.Group();
  /** Where a bat sits while batting: in front of the chest, turned by batting(). */
  readonly grip = new THREE.Group();
  private batPose: { angle: number; lift: number } | null = null;
  private throwT: number | null = null;
  private dive = 0;
  private reach = 0;
  private bench: number | null = null;
  private readonly body: THREE.SkinnedMesh;
  private readonly colors: Record<AvatarRegion, THREE.Color>;
  /** Each bone's world matrix in the standing rest pose, where every part is built. */
  private readonly rest: THREE.Matrix4[];
  private regions: Uint8Array = new Uint8Array(0);
  private styled = '';

  constructor(look: AvatarLook = DEFAULT_LOOK) {
    this.colors = regionColors(look);
    this.root.add(this.hips);
    this.hips.add(this.torso);
    this.hips.position.y = STAND_HIPS;
    this.legs = [new Leg(this.hips, 1), new Leg(this.hips, -1)];
    this.arms = [new Arm(this.torso, 1), new Arm(this.torso, -1)];
    this.hand.position.set(0, -0.24, 0.02);
    this.hand.rotation.x = 1.25;
    this.arms[1].elbow.add(this.hand);
    this.grip.position.set(-0.08, 0.42, 0.28);
    this.grip.rotation.order = 'YXZ';
    this.hips.add(this.grip);

    const [left, right] = this.legs;
    const [leftArm, rightArm] = this.arms;
    const bones: Record<AvatarBone, THREE.Bone> = {
      hips: this.hips,
      torso: this.torso,
      hipL: left.hip,
      kneeL: left.knee,
      hipR: right.hip,
      kneeR: right.knee,
      shoulderL: leftArm.shoulder,
      elbowL: leftArm.elbow,
      shoulderR: rightArm.shoulder,
      elbowR: rightArm.elbow,
    };
    this.root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(AVATAR_BONES.map((name) => bones[name]));
    this.rest = skeleton.bones.map((bone) => bone.matrixWorld.clone());
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
    this.body = new THREE.SkinnedMesh(new THREE.BufferGeometry(), material);
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    this.body.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.6);
    this.restyle('short', 'none', false);
    this.root.add(this.body);
    this.body.bind(skeleton);
  }

  /** Adds a piece built in the torso's space, so it leans and turns with the body. */
  wear(piece: THREE.Object3D) {
    this.torso.add(piece);
  }

  /** Recolours the figure and rebuilds its hair, facial hair and cap. */
  setAppearance(look: Appearance) {
    recolor(this.colors, look);
    this.colors.cap.set(look.capColor);
    this.restyle(look.hairStyle, look.facialHair, look.cap);
  }

  private restyle(hair: HairStyle, face: FacialHair, cap: boolean) {
    const key = `${hair}:${face}:${cap}`;
    if (key !== this.styled) {
      this.styled = key;
      const { geometry, regions } = skinParts([...bodyParts(), ...styleParts(hair, face, cap)], this.rest);
      this.body.geometry.dispose();
      this.body.geometry = geometry;
      this.regions = regions;
    }
    paintRegions(this.body.geometry, this.regions, this.colors);
  }

  /** angle turns the bat round the body (0 points it at the plate), lift raises it; null ends batting. */
  batting(pose: { angle: number; lift: number } | null) {
    this.batPose = pose;
  }

  /** Throwing motion from 0 (set) to 1 (follow-through); null ends it. */
  throwing(t: number | null) {
    this.throwT = t;
  }

  /** How far into a dive the figure is, from 0 (standing) to 1 (stretched out on the ground). */
  diving(amount: number) {
    this.dive = amount;
  }

  /** How far the glove is stretched up over the head for a jump, from 0 to 1. */
  reaching(amount: number) {
    this.reach = amount;
  }

  /** Lying on a bench with the head toward -Z, pressing a bar: lift 0 is the bar at the chest, 1 is arms locked out; null gets up. */
  benching(lift: number | null) {
    this.bench = lift;
  }

  /** Feet put down since the figure was made, one per half stride, for footstep sounds. */
  get footfalls(): number {
    return Math.floor(this.phase / Math.PI);
  }

  /** The horizontal speed the figure last walked or ran at, in metres per second. */
  get pace(): number {
    return this.speed;
  }

  /** speed is horizontal metres per second; crouching and airborne blend the pose. */
  update(dt: number, speed: number, crouching: boolean, airborne: boolean) {
    const approach = (current: number, target: number, rate: number) => current + (target - current) * Math.min(1, dt * rate);
    this.time += dt;
    this.speed = speed;
    this.crouch = approach(this.crouch, crouching ? 1 : 0, 12);
    this.air = approach(this.air, airborne ? 1 : 0, 10);
    this.move = approach(this.move, Math.min(1, speed / 4.5), 10);
    const sprint = Math.max(0, Math.min(1, (speed - 4.5) / 3.5));
    this.phase += dt * (speed * (crouching ? 3.2 : 2.1) + 0.0001);

    const stride = this.move * (0.55 + sprint * 0.35) * (1 - this.air);
    const bob = Math.abs(Math.sin(this.phase)) * 0.05 * this.move * (1 - this.air);
    const breathe = Math.sin(this.time * 2) * 0.008 * (1 - this.move);

    const crouchHip = 0.98 * this.crouch;
    this.hips.position.y = STAND_HIPS + (CROUCH_HIPS - STAND_HIPS) * this.crouch + bob + breathe;
    this.torso.rotation.x = 0.08 * this.move + 0.2 * sprint + 0.35 * this.crouch;

    this.legs.forEach((leg, index) => {
      const p = this.phase + index * Math.PI;
      const swing = -Math.sin(p) * stride;
      const knee = Math.max(0, Math.sin(p + 1.3)) * stride * 1.4;
      const hip = swing - crouchHip - this.air * (index === 0 ? 0.9 : 0.3);
      const bend = knee + crouchHip * 2 + this.air * (index === 0 ? 1.3 : 0.5);
      leg.pose(hip, bend);
    });

    this.arms.forEach((arm, index) => {
      const p = this.phase + index * Math.PI;
      const swing = Math.sin(p) * stride * 0.9 - this.crouch * 0.5 - this.air * 0.4;
      const side = index === 0 ? 1 : -1;
      arm.pose(swing, side * (0.08 + this.air * 0.5), -0.25 - this.move * 0.35 - sprint * 0.5);
    });

    const bat = this.batPose;
    this.grip.visible = bat !== null;
    if (bat) {
      this.grip.rotation.set(-bat.lift, bat.angle, 0);
      this.torso.rotation.y = THREE.MathUtils.clamp(bat.angle * 0.35, -0.7, 0.8);
      this.arms.forEach((arm, index) => arm.pose(-1.25 + bat.lift * 0.4, index === 0 ? -0.45 : 0.35, -0.5));
    } else this.torso.rotation.y = 0;

    const t = this.throwT;
    if (t !== null) {
      const [glove, pitching] = this.arms;
      const [front, back] = this.legs;
      const reach = t < 0.55 ? (t / 0.55) * 2.8 : t < 0.75 ? 2.8 - ((t - 0.55) / 0.2) * 4.4 : -1.6 + ((t - 0.75) / 0.25) * 1;
      pitching.pose(reach, -0.25, -0.4);
      glove.pose(t < 0.6 ? -1.3 : -0.4, 0.3, -1.2);
      const lift = Math.sin(Math.min(1, t / 0.6) * Math.PI) * 1.3;
      front.pose(-lift, lift * 1.2);
      back.pose(t > 0.7 ? 0.5 : 0, t > 0.7 ? 0.6 : 0);
      this.torso.rotation.x = t > 0.55 && t < 0.9 ? 0.45 : 0.05;
    }

    const reach = this.reach;
    if (reach > 0) {
      const [glove, other] = this.arms;
      glove.pose(-3.05 * reach, 0.12 * reach, -0.05);
      other.pose(-2.2 * reach, -0.25 * reach, -0.4 * reach);
      this.legs.forEach((leg, index) => leg.pose(-0.35 * reach * (index === 0 ? 1 : 0.4), 0.7 * reach));
    }

    const dive = this.dive;
    this.hips.rotation.x = dive * 1.45;
    if (dive > 0) {
      this.hips.position.y += (0.3 - this.hips.position.y) * dive;
      this.torso.rotation.x *= 1 - dive;
      this.legs.forEach((leg, index) => leg.pose(0.25 * dive * (index === 0 ? 1 : -0.4), 0.3 * dive));
      this.arms.forEach((arm, index) => arm.pose(-2.9 * dive, (index === 0 ? 0.2 : -0.2) * dive, -0.1));
    }

    const lift = this.bench;
    if (lift !== null) {
      this.hips.rotation.x = -Math.PI / 2;
      this.hips.position.y = BENCH_HIPS;
      this.torso.rotation.set(0, 0, 0);
      this.legs.forEach((leg) => leg.pose(0.3, 1.27));
      this.arms.forEach((arm, index) => arm.press((index === 0 ? 1 : -1) * (0.15 + 1.1 * (1 - lift))));
    }
  }
}
