import * as THREE from 'three';
import { BATTERS_BOX } from '../ballpark/field.js';

const COLOR = '#f2c14e';
const EDGE = 0.08;
const ARROW_HEIGHT = 2.4;

/** The batter's box lit up and an arrow bobbing over it, in field space, while the player is called up to bat. */
export class BoxMarker {
  readonly group = new THREE.Group();
  private readonly fill = new THREE.MeshBasicMaterial({ color: COLOR, fog: false, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
  private readonly edge = new THREE.MeshBasicMaterial({ color: COLOR, fog: false, side: THREE.DoubleSide });
  private readonly arrow: THREE.Mesh;
  private clock = 0;

  constructor() {
    const { x0, x1, z0, z1 } = BATTERS_BOX;
    const width = x1 - x0;
    const length = z1 - z0;
    this.group.position.set((x0 + x1) / 2, 0.045, (z0 + z1) / 2);
    this.group.add(new THREE.Mesh(new THREE.PlaneGeometry(width, length).rotateX(-Math.PI / 2), this.fill));
    for (const side of [-1, 1]) {
      const across = new THREE.Mesh(new THREE.PlaneGeometry(width + EDGE, EDGE).rotateX(-Math.PI / 2), this.edge);
      across.position.set(0, 0.002, (side * length) / 2);
      const along = new THREE.Mesh(new THREE.PlaneGeometry(EDGE, length + EDGE).rotateX(-Math.PI / 2), this.edge);
      along.position.set((side * width) / 2, 0.002, 0);
      this.group.add(across, along);
    }
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 16).rotateX(Math.PI), this.edge);
    this.group.add(this.arrow);
    this.group.visible = false;
  }

  update(dt: number, showing: boolean) {
    this.group.visible = showing;
    if (!showing) return;
    this.clock += dt;
    this.fill.opacity = 0.18 + 0.14 * (0.5 + 0.5 * Math.sin(this.clock * 4));
    this.arrow.position.y = ARROW_HEIGHT + 0.2 * Math.sin(this.clock * 3);
    this.arrow.rotation.y = this.clock * 1.5;
  }
}
