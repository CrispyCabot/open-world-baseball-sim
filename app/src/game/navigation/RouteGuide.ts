import * as THREE from 'three';
import { ROUTE_COLOUR } from '../worldmap/marks.js';
import type { Navigation } from './Navigation.js';

const SPACING = 6;
const REACH = 200;
const MAX_CHEVRONS = Math.ceil(REACH / SPACING) + 2;
const LIFT = 0.04;
const BEACON_HEIGHT = 70;

/** A flat arrowhead pointing along +Z, lying on the road. */
function chevron(): THREE.BufferGeometry {
  const tip = 0.75;
  const back = -0.45;
  const arm = 1.05;
  const thick = 0.5;
  const outline = [
    [0, tip],
    [arm, back],
    [arm, back - thick],
    [0, tip - thick],
    [-arm, back - thick],
    [-arm, back],
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(outline.flatMap(([x = 0, z = 0]) => [x, 0, z]), 3));
  geometry.setIndex([0, 2, 1, 0, 3, 2, 0, 5, 4, 0, 4, 3]);
  return geometry;
}

/** The route in the world: chevrons along the road ahead of the player and a tall beam over the destination. */
export class RouteGuide {
  readonly group = new THREE.Group();
  private readonly chevrons: THREE.InstancedMesh;
  private readonly beacon: THREE.Mesh;
  private revision = -1;
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly at = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly one = new THREE.Vector3(1, 1, 1);

  constructor() {
    const material = new THREE.MeshBasicMaterial({
      color: ROUTE_COLOUR,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.chevrons = new THREE.InstancedMesh(chevron(), material, MAX_CHEVRONS);
    this.chevrons.count = 0;
    this.chevrons.frustumCulled = false;
    this.beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.2, BEACON_HEIGHT, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: ROUTE_COLOUR, transparent: true, opacity: 0.3, depthWrite: false, fog: false, side: THREE.DoubleSide }),
    );
    this.beacon.visible = false;
    this.group.add(this.chevrons, this.beacon);
  }

  update(navigation: Navigation) {
    if (navigation.revision === this.revision) return;
    this.revision = navigation.revision;
    const destination = navigation.destination;
    this.beacon.visible = !!destination;
    if (destination) this.beacon.position.set(destination.x, BEACON_HEIGHT / 2, destination.z);

    const { ahead, roadFrom, roadTo, done } = navigation.progress;
    let count = 0;
    let along = 0;
    for (let n = 1; n < ahead.length && n <= roadTo && along < REACH; n++) {
      const a = ahead[n - 1];
      const b = ahead[n];
      if (!a || !b) continue;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      if (n - 1 >= roadFrom && length > 0.01) {
        this.turn.setFromAxisAngle(this.up, Math.atan2(b.x - a.x, b.z - a.z));
        const start = done + along;
        let offset = Math.ceil(start / SPACING) * SPACING - start;
        if (along === 0 && offset < 1.5) offset += SPACING;
        for (; offset < length && along + offset < REACH && count < MAX_CHEVRONS; offset += SPACING) {
          const t = offset / length;
          this.at.set(a.x + (b.x - a.x) * t, LIFT, a.z + (b.z - a.z) * t);
          this.matrix.compose(this.at, this.turn, this.one);
          this.chevrons.setMatrixAt(count++, this.matrix);
        }
      }
      along += length;
    }
    this.chevrons.count = count;
    this.chevrons.instanceMatrix.needsUpdate = true;
  }
}
