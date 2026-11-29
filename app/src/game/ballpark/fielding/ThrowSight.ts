import * as THREE from 'three';
import { HOME } from '../field.js';
import type { FielderState } from './FielderState.js';

const ON_TOP = 20;
const METER_HEIGHT = 1;
const WEAK = new THREE.Color('#6fb39d');
const FULL = new THREE.Color('#f2c14e');

function overlay(color: string, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide });
}

/** What the thrower sees while aiming: the sight along a manual throw with its power meter, or rings under the fielders an automatic throw can pick. Field space. */
export class ThrowSight {
  readonly group = new THREE.Group();
  private readonly sight = new THREE.Group();
  private readonly meter = new THREE.Group();
  private readonly powerMaterial = overlay(WEAK.getStyle(), 0.95);
  private readonly powerBar = new THREE.Mesh(new THREE.PlaneGeometry(0.07, METER_HEIGHT).translate(0, METER_HEIGHT / 2, 0), this.powerMaterial);
  private readonly targetGeometry = new THREE.RingGeometry(0.55, 0.75, 28).rotateX(-Math.PI / 2);
  private readonly targetMaterial = overlay('#f7f4ec', 0.55);
  private readonly pointedMaterial = overlay('#f2c14e', 0.95);
  private readonly targets = new Map<string, THREE.Mesh>();
  private readonly scratch = new THREE.Vector3();

  constructor() {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.42, 28), overlay('#f2c14e', 0.95));
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), overlay('#f7f4ec', 0.95));
    this.sight.add(ring, dot);
    const track = new THREE.Mesh(new THREE.PlaneGeometry(0.1, METER_HEIGHT + 0.03).translate(0, METER_HEIGHT / 2, 0), overlay('#151614', 0.6));
    this.meter.add(track, this.powerBar);
    for (const mesh of [ring, dot, track, this.powerBar]) mesh.renderOrder = ON_TOP;
    this.powerBar.renderOrder = ON_TOP + 1;
    this.group.add(this.sight, this.meter);
    this.clear();
  }

  clear() {
    this.sight.visible = false;
    this.meter.visible = false;
    this.showTargets([], null);
  }

  /** The sight along a manual throw at `at`, facing the thrower, and the power meter to the right of the thrower as the throw camera sees it. */
  showSight(from: THREE.Vector3 | null, at: THREE.Vector3, power: number | null) {
    this.sight.visible = from !== null;
    this.meter.visible = from !== null && power !== null;
    if (!from) return;
    this.sight.position.copy(at);
    this.sight.lookAt(this.scratch.copy(from).add(HOME));
    const dx = at.x - from.x;
    const dz = at.z - from.z;
    const length = Math.hypot(dx, dz) || 1;
    const facing = Math.atan2(-dx, -dz);
    this.meter.position.set(from.x - (dz / length) * 1.4, from.y + 0.75, from.z + (dx / length) * 1.4);
    this.meter.rotation.y = facing;
    const value = power ?? 0;
    this.powerBar.scale.y = Math.max(value, 0.001);
    this.powerMaterial.color.lerpColors(WEAK, FULL, value);
  }

  /** Rings under the fielders an automatic throw can go to, the one under the sight brighter. */
  showTargets(fielders: readonly FielderState[], pointed: string | null) {
    for (const [id, ring] of this.targets) ring.visible = fielders.some((fielder) => fielder.id === id);
    for (const fielder of fielders) {
      let ring = this.targets.get(fielder.id);
      if (!ring) {
        ring = new THREE.Mesh(this.targetGeometry, this.targetMaterial);
        ring.renderOrder = ON_TOP;
        this.targets.set(fielder.id, ring);
        this.group.add(ring);
      }
      ring.visible = true;
      ring.material = fielder.id === pointed ? this.pointedMaterial : this.targetMaterial;
      ring.position.set(fielder.position.x, 0.05, fielder.position.z);
    }
  }
}
