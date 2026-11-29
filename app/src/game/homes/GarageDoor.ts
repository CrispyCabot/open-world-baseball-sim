import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { SoundPosition } from '../audio/SoundPosition.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { frameGroup } from '../buildings/frame.js';
import type { HomeLook } from './HomeLook.js';
import type { HomePlan } from './HomePlan.js';

const SLAT = 0.5;
const SPEED = 0.8;
const geometries = new Map<string, THREE.BufferGeometry>();
const materials = new Map<string, THREE.MeshStandardMaterial>();

function slats(width: number, height: number): THREE.BufferGeometry {
  const key = `${width.toFixed(2)}x${height.toFixed(2)}`;
  const found = geometries.get(key);
  if (found) return found;
  const count = Math.max(1, Math.round(height / SLAT));
  const step = height / count;
  const parts = Array.from({ length: count }, (_, n) => new THREE.BoxGeometry(width, step - 0.03, 0.05).translate(0, (n + 0.5) * step - height / 2, n % 2 ? 0.004 : 0));
  const merged = mergeGeometries(parts) ?? new THREE.BoxGeometry(width, height, 0.05);
  for (const part of parts) part.dispose();
  geometries.set(key, merged);
  return merged;
}

function paint(colour: string): THREE.MeshStandardMaterial {
  const found = materials.get(colour);
  if (found) return found;
  const material = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.55, metalness: 0.3 });
  materials.set(colour, material);
  return material;
}

/** A roll-up door that slides up into the wall above the opening as the player comes near; it never blocks anything. */
export class GarageDoor {
  readonly group: THREE.Group;
  private readonly panel: THREE.Mesh;
  private readonly rail: THREE.Mesh;
  private readonly base: number;
  private readonly height: number;
  private amount = 0;
  private moving = false;
  private readonly spot: SoundPosition;

  constructor(home: HomePlan, look: HomeLook) {
    const { width, height } = home.plan.door;
    this.base = home.plan.frame.base;
    this.spot = { x: home.plan.frame.x, z: home.plan.frame.z };
    this.height = height;
    this.group = frameGroup(home.plan.frame);
    this.panel = new THREE.Mesh(slats(width, height), paint(look.door.colour));
    this.rail = new THREE.Mesh(slats(width, 0.12), paint(look.door.trim));
    this.rail.position.set(0, -height / 2 + 0.06, -0.02);
    this.panel.add(this.rail);
    this.panel.castShadow = true;
    this.panel.receiveShadow = true;
    this.group.add(this.panel);
    this.place();
  }

  restyle(look: HomeLook) {
    this.panel.material = paint(look.door.colour);
    this.rail.material = paint(look.door.trim);
  }

  update(dt: number, open: boolean) {
    const target = open ? 1 : 0;
    if (this.amount === target) {
      if (this.moving) audio.play('city.garage.stop', { at: this.spot });
      this.moving = false;
      return;
    }
    if (!this.moving) audio.play('city.garage.move', { at: this.spot });
    this.moving = true;
    this.amount = THREE.MathUtils.clamp(this.amount + Math.sign(target - this.amount) * dt * SPEED, 0, 1);
    this.place();
  }

  private place() {
    this.panel.position.set(0, this.base + this.height / 2 + this.amount * this.height, 0.15);
  }
}
