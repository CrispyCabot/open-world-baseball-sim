import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { LoopHandle } from '../audio/LoopHandle.js';
import type { GroundPoint } from '../navigation/GroundPoint.js';
import { POLICE } from './tuning.js';

const ACCELERATION = 9;
const LEAVE_AFTER = 12;
const ROTOR_SPIN = 28;
const HULL = new THREE.MeshStandardMaterial({ color: '#1d2d52', roughness: 0.5, metalness: 0.3 });
const DARK = new THREE.MeshStandardMaterial({ color: '#15171c', roughness: 0.7 });

/**
 * The police helicopter at the top wanted level: it flies over where the police think the player is and sees
 * anyone standing in its spotlight, walls or not, but never inside. A fast car leaves it behind.
 */
export class Helicopter {
  readonly group = new THREE.Group();
  x: number;
  z: number;
  /** True when the player stood in the spotlight at the last look. */
  sees = false;
  leaving = false;
  leftFor = 0;
  private vx = 0;
  private vz = 0;
  private heading = 0;
  private readonly craft = new THREE.Group();
  private readonly rotor = new THREE.Group();
  private readonly beam: THREE.MeshBasicMaterial;
  private readonly pool: THREE.MeshBasicMaterial;
  private readonly cone: THREE.Mesh;
  private readonly disc: THREE.Mesh;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly sound: LoopHandle;

  constructor(x: number, z: number) {
    this.x = x;
    this.z = z;
    const { height, beam } = POLICE.helicopter;
    const box = (w: number, h: number, d: number, px: number, py: number, pz: number, material: THREE.Material) => {
      const geometry = new THREE.BoxGeometry(w, h, d);
      this.geometries.push(geometry);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(px, py, pz);
      return mesh;
    };
    const craft = this.craft;
    craft.rotation.order = 'XZY';
    craft.add(box(1.8, 1.6, 3.6, 0, 0, 0, HULL), box(0.4, 0.4, 3.4, 0, 0.3, -3.2, HULL), box(0.1, 1, 0.8, 0, 0.7, -4.8, HULL), box(0.15, 0.15, 3.2, -0.8, -1, 0, DARK), box(0.15, 0.15, 3.2, 0.8, -1, 0, DARK));
    this.rotor.add(box(9, 0.05, 0.3, 0, 0, 0, DARK), box(0.3, 0.05, 9, 0, 0, 0, DARK));
    this.rotor.position.y = 1;
    craft.add(this.rotor);
    craft.position.y = height;
    this.beam = new THREE.MeshBasicMaterial({ color: '#fff6dc', transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.pool = new THREE.MeshBasicMaterial({ color: '#fff6dc', transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending });
    const coneGeometry = new THREE.ConeGeometry(beam, height - 1, 20, 1, true);
    const discGeometry = new THREE.CircleGeometry(beam, 24);
    this.geometries.push(coneGeometry, discGeometry);
    this.cone = new THREE.Mesh(coneGeometry, this.beam);
    this.cone.position.y = (height - 1) / 2;
    this.disc = new THREE.Mesh(discGeometry, this.pool);
    this.disc.rotation.x = -Math.PI / 2;
    this.disc.position.y = 0.08;
    this.group.add(craft, this.cone, this.disc);
    this.sound = audio.loop('pursuit.helicopter', { at: { x, z } });
    this.place();
  }

  /** Flies at goal, or away once leaving, and looks for the player in the spotlight. */
  update(dt: number, goal: GroundPoint, player: GroundPoint, hidden: boolean, night: boolean) {
    const { speed, beam } = POLICE.helicopter;
    if (this.leaving) this.leftFor += dt;
    const dx = (this.leaving ? this.x * 3 : goal.x) - this.x;
    const dz = (this.leaving ? this.z * 3 : goal.z) - this.z;
    const far = Math.hypot(dx, dz);
    const want = this.leaving ? speed : Math.min(speed, far * 0.8);
    const wx = far > 0.01 ? (dx / far) * want : 0;
    const wz = far > 0.01 ? (dz / far) * want : 0;
    const step = ACCELERATION * dt;
    this.vx += THREE.MathUtils.clamp(wx - this.vx, -step, step);
    this.vz += THREE.MathUtils.clamp(wz - this.vz, -step, step);
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.rotor.rotation.y += ROTOR_SPIN * dt;
    this.beam.opacity = night ? 0.16 : 0.05;
    this.pool.opacity = night ? 0.32 : 0.12;
    this.cone.visible = this.disc.visible = !this.leaving;
    this.sees = !this.leaving && !hidden && Math.hypot(player.x - this.x, player.z - this.z) < beam;
    this.sound.set({ at: { x: this.x, z: this.z } });
    this.place();
  }

  get gone(): boolean {
    return this.leaving && this.leftFor > LEAVE_AFTER;
  }

  private place() {
    this.group.position.set(this.x, 0, this.z);
    const lean = 0.012;
    if (Math.hypot(this.vx, this.vz) > 1) this.heading = Math.atan2(this.vx, this.vz);
    this.craft.rotation.set(this.vz * lean, this.heading, -this.vx * lean);
  }

  dispose() {
    this.sound.stop(1.5);
    for (const geometry of this.geometries) geometry.dispose();
    this.beam.dispose();
    this.pool.dispose();
    this.group.removeFromParent();
  }
}
