import type { Appearance, FacialHair, HairStyle } from '@owbs/shared';
import * as THREE from 'three';
import type { AvatarLook } from './AvatarLook.js';

const THIGH = 0.45;
const SHIN = 0.45;
const STAND_HIPS = 0.95;
const CROUCH_HIPS = 0.55;
/** Hip height lying on a 0.5 m bench, so the back rests on it. */
const BENCH_HIPS = 0.64;
const UPPER_ARM = 0.3;
const FOREARM = 0.26;

const DEFAULT_LOOK: AvatarLook = { skin: '#d9a982', shirt: '#2f8f83', pants: '#2c3440', shoes: '#efeae0', hair: '#3b2a1e' };

interface Materials {
  skin: THREE.MeshStandardMaterial;
  shirt: THREE.MeshStandardMaterial;
  pants: THREE.MeshStandardMaterial;
  shoes: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  cap: THREE.MeshStandardMaterial;
}

/** One box of hair, a beard or a cap in the torso's space: size, centre, and whether a cap covers it. */
type Piece = [w: number, h: number, d: number, x: number, y: number, z: number, top?: boolean];

const SHORT: Piece[] = [
  [0.3, 0.1, 0.3, 0, 0.98, 0, true],
  [0.3, 0.16, 0.06, 0, 0.9, -0.13],
];
const HAIR: Record<HairStyle, Piece[]> = {
  short: SHORT,
  buzz: [[0.29, 0.04, 0.29, 0, 0.96, 0, true], [0.29, 0.1, 0.03, 0, 0.9, -0.14]],
  long: [SHORT[0] as Piece, [0.31, 0.4, 0.07, 0, 0.8, -0.135], [0.03, 0.26, 0.22, 0.15, 0.85, -0.03], [0.03, 0.26, 0.22, -0.15, 0.85, -0.03]],
  ponytail: [...SHORT, [0.09, 0.26, 0.08, 0, 0.8, -0.2]],
  mohawk: [[0.08, 0.16, 0.3, 0, 1.04, 0, true], [0.08, 0.16, 0.05, 0, 0.92, -0.14]],
  afro: [[0.42, 0.26, 0.4, 0, 1.02, -0.02, true], [0.4, 0.18, 0.08, 0, 0.88, -0.16]],
  bald: [],
};
const MOUSTACHE: Piece = [0.14, 0.035, 0.03, 0, 0.765, 0.15];
const FACE: Record<FacialHair, Piece[]> = {
  none: [],
  stubble: [[0.27, 0.11, 0.015, 0, 0.73, 0.145], [0.015, 0.12, 0.16, 0.143, 0.77, 0.06], [0.015, 0.12, 0.16, -0.143, 0.77, 0.06]],
  moustache: [MOUSTACHE],
  goatee: [MOUSTACHE, [0.1, 0.09, 0.03, 0, 0.69, 0.15]],
  beard: [MOUSTACHE, [0.3, 0.13, 0.07, 0, 0.7, 0.12], [0.03, 0.2, 0.2, 0.15, 0.76, 0.04], [0.03, 0.2, 0.2, -0.15, 0.76, 0.04]],
};
const CAP: Piece[] = [
  [0.31, 0.12, 0.31, 0, 1.0, 0],
  [0.27, 0.025, 0.15, 0, 0.955, 0.21],
];

function limb(width: number, length: number, depth: number, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, length, depth).translate(0, -length / 2, 0), material);
  mesh.castShadow = true;
  return mesh;
}

function joint(parent: THREE.Object3D, x: number, y: number, z = 0): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  parent.add(pivot);
  return pivot;
}

class Leg {
  readonly hip: THREE.Group;
  readonly knee: THREE.Group;

  constructor(parent: THREE.Object3D, side: number, { pants, shoes }: Materials) {
    this.hip = joint(parent, side * 0.13, 0);
    this.hip.add(limb(0.19, THIGH, 0.22, pants));
    this.knee = joint(this.hip, 0, -THIGH);
    this.knee.add(limb(0.17, SHIN, 0.19, pants));
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.3), shoes);
    foot.position.set(0, -SHIN - 0.01, 0.05);
    foot.castShadow = true;
    this.knee.add(foot);
  }

  pose(hip: number, knee: number) {
    this.hip.rotation.x = hip;
    this.knee.rotation.x = knee;
  }
}

class Arm {
  readonly shoulder: THREE.Group;
  readonly elbow: THREE.Group;

  constructor(parent: THREE.Object3D, side: number, { shirt, skin }: Materials) {
    this.shoulder = joint(parent, side * 0.32, 0.56);
    this.shoulder.add(limb(0.14, UPPER_ARM, 0.15, shirt));
    this.elbow = joint(this.shoulder, 0, -UPPER_ARM);
    this.elbow.add(limb(0.12, FOREARM, 0.13, skin));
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

/** A blocky figure that faces +Z with its origin between the feet. */
export class Avatar {
  readonly root = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly legs: [Leg, Leg];
  private readonly arms: [Arm, Arm];
  private phase = 0;
  private crouch = 0;
  private air = 0;
  private move = 0;
  private time = 0;
  /** Where a carried prop goes: the right hand, pointing down and a little forward. */
  readonly hand: THREE.Group;
  /** Where a bat sits while batting: in front of the chest, turned by batting(). */
  readonly grip = new THREE.Group();
  private batPose: { angle: number; lift: number } | null = null;
  private throwT: number | null = null;
  private dive = 0;
  private reach = 0;
  private bench: number | null = null;
  private readonly materials: Materials;
  /** Hair, facial hair and cap, rebuilt by restyle(). */
  private readonly style = new THREE.Group();

  constructor(look: AvatarLook = DEFAULT_LOOK) {
    const materials: Materials = {
      skin: new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.8 }),
      shirt: new THREE.MeshStandardMaterial({ color: look.shirt, roughness: 0.8 }),
      pants: new THREE.MeshStandardMaterial({ color: look.pants, roughness: 0.9 }),
      shoes: new THREE.MeshStandardMaterial({ color: look.shoes, roughness: 0.7 }),
      hair: new THREE.MeshStandardMaterial({ color: look.hair, roughness: 0.9 }),
      cap: new THREE.MeshStandardMaterial({ color: '#1f3b73', roughness: 0.75 }),
    };
    this.materials = materials;
    const { skin, shirt } = materials;
    this.root.add(this.hips);
    this.hips.add(this.torso);

    const body = limb(0.52, 0.62, 0.28, shirt);
    body.position.y = 0.62;
    this.torso.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), skin);
    head.position.y = 0.82;
    head.castShadow = true;
    this.torso.add(head, this.style);
    this.restyle('short', 'none', false);

    this.legs = [new Leg(this.hips, 1, materials), new Leg(this.hips, -1, materials)];
    this.arms = [new Arm(this.torso, 1, materials), new Arm(this.torso, -1, materials)];
    this.hand = joint(this.arms[1].elbow, 0, -0.24, 0.02);
    this.hand.rotation.x = 1.25;
    this.grip.position.set(-0.08, 0.42, 0.28);
    this.grip.rotation.order = 'YXZ';
    this.hips.add(this.grip);
  }

  /** Adds a piece built in the torso's space, so it leans and turns with the body. */
  wear(piece: THREE.Object3D) {
    this.torso.add(piece);
  }

  /** Recolours the figure and rebuilds its hair, facial hair and cap. */
  setAppearance(look: Appearance) {
    const { materials } = this;
    materials.skin.color.set(look.skin);
    materials.shirt.color.set(look.shirt);
    materials.pants.color.set(look.pants);
    materials.shoes.color.set(look.shoes);
    materials.hair.color.set(look.hair);
    materials.cap.color.set(look.capColor);
    this.restyle(look.hairStyle, look.facialHair, look.cap);
  }

  private restyle(hair: HairStyle, face: FacialHair, cap: boolean) {
    for (const child of [...this.style.children]) {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
      this.style.remove(child);
    }
    const add = (pieces: Piece[], material: THREE.Material) => {
      for (const [w, h, d, x, y, z, top] of pieces) {
        if (cap && top) continue;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        this.style.add(mesh);
      }
    };
    add(HAIR[hair], this.materials.hair);
    add(FACE[face], this.materials.hair);
    if (cap) add(CAP, this.materials.cap);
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

  /** speed is horizontal metres per second; crouching and airborne blend the pose. */
  update(dt: number, speed: number, crouching: boolean, airborne: boolean) {
    const approach = (current: number, target: number, rate: number) => current + (target - current) * Math.min(1, dt * rate);
    this.time += dt;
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
