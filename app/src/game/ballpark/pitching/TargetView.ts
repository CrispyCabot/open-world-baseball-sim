import * as THREE from 'three';
import { CONTACT_Z } from '../field.js';
import { BALL_RADIUS } from '../flight.js';
import { ZONE } from '../zone.js';

const ON_TOP = 20;
const RETICLE = 0.075;
const METER_GAP = 0.09;
const METER_WIDTH = 0.05;
const FUSE_GAP = 0.08;
const FUSE_HEIGHT = 0.025;
const WEAK = new THREE.Color('#6fb39d');
const FULL = new THREE.Color('#f2c14e');
const FADING = new THREE.Color('#d9644a');

function overlay(color: string, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide });
}

function crossHair(material: THREE.Material): THREE.Group {
  const cross = new THREE.Group();
  for (const [w, h] of [
    [RETICLE * 0.9, 0.006],
    [0.006, RETICLE * 0.9],
  ] as const) {
    cross.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), material));
  }
  return cross;
}

/**
 * What the pitcher sees over the plate from behind the mound: the zone, the aim reticle, the spot it was knocked off
 * while loading, the power meter on the zone's +X side (the right from the mound), the time left under it and the last pitch.
 */
export class TargetView {
  readonly group = new THREE.Group();
  private readonly reticle = new THREE.Group();
  private readonly ghost = new THREE.Mesh(new THREE.RingGeometry(RETICLE * 0.82, RETICLE, 32), overlay('#f7f4ec', 0.5));
  private readonly marker = new THREE.Group();
  private readonly meter = new THREE.Group();
  private readonly powerMaterial = overlay(WEAK.getStyle(), 0.95);
  private readonly powerBar: THREE.Mesh;
  private readonly fuse: THREE.Mesh;

  constructor() {
    const { left, right, bottom, top } = ZONE;
    const outline = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(left, bottom, 0),
        new THREE.Vector3(right, bottom, 0),
        new THREE.Vector3(right, top, 0),
        new THREE.Vector3(left, top, 0),
      ]),
      new THREE.LineBasicMaterial({ color: '#f1eee6', transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, fog: false }),
    );
    const gold = overlay('#f2c14e', 0.95);
    this.reticle.add(new THREE.Mesh(new THREE.RingGeometry(RETICLE * 0.8, RETICLE, 32), gold), crossHair(gold));

    const ring = new THREE.Mesh(new THREE.RingGeometry(BALL_RADIUS * 0.82, BALL_RADIUS * 1.2, 24), overlay('#1b1c1a', 0.9));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(BALL_RADIUS * 0.82, 24), overlay('#f7f4ec', 0.9));
    this.marker.add(fill, ring);

    const height = top - bottom;
    const track = new THREE.Mesh(new THREE.PlaneGeometry(METER_WIDTH + 0.016, height + 0.016).translate(0, height / 2, 0), overlay('#151614', 0.6));
    this.powerBar = new THREE.Mesh(new THREE.PlaneGeometry(METER_WIDTH, height).translate(0, height / 2, 0), this.powerMaterial);
    this.meter.position.set(right + METER_GAP + METER_WIDTH / 2, bottom, 0);
    const peak = new THREE.Mesh(new THREE.PlaneGeometry(METER_WIDTH + 0.03, 0.008).translate(0, height, 0), overlay('#f7f4ec', 0.95));
    this.meter.add(track, this.powerBar, peak);
    this.fuse = new THREE.Mesh(new THREE.PlaneGeometry(right - left, FUSE_HEIGHT).translate((right - left) / 2, 0, 0), overlay('#f7f4ec', 0.85));
    this.fuse.position.set(left, bottom - FUSE_GAP, 0);

    const layers: [THREE.Object3D, number][] = [
      [track, 0],
      [this.powerBar, 1],
      [peak, 2],
      [this.fuse, 1],
      [outline, 1],
      [this.ghost, 2],
      [fill, 3],
      [ring, 3],
    ];
    for (const [object, layer] of layers) object.renderOrder = ON_TOP + layer;
    this.reticle.traverse((object) => (object.renderOrder = ON_TOP + 4));
    this.group.position.z = CONTACT_Z;
    this.group.add(outline, this.meter, this.fuse, this.ghost, this.marker, this.reticle);
    this.group.visible = false;
    this.show(null, null, null, false, null);
    this.showMarker(null);
  }

  setVisible(visible: boolean) {
    this.group.visible = visible;
  }

  /** aim and intended are (x, height) on the contact plane; power and timeLeft are 0 to 1, all null while not loading. Falling power turns red. */
  show(aim: THREE.Vector2 | null, intended: THREE.Vector2 | null, power: number | null, falling: boolean, timeLeft: number | null) {
    this.reticle.visible = aim !== null;
    if (aim) this.reticle.position.set(aim.x, aim.y, 0);
    this.ghost.visible = intended !== null;
    if (intended) this.ghost.position.set(intended.x, intended.y, 0);
    const value = power ?? 0;
    this.powerBar.visible = value > 0;
    this.powerBar.scale.y = Math.max(value, 0.001);
    if (falling) this.powerMaterial.color.lerpColors(FADING, FULL, value);
    else this.powerMaterial.color.lerpColors(WEAK, FULL, value);
    this.fuse.visible = timeLeft !== null;
    this.fuse.scale.x = Math.max(timeLeft ?? 0, 0.001);
  }

  showMarker(at: THREE.Vector3 | null) {
    this.marker.visible = at !== null;
    if (at) this.marker.position.set(at.x, at.y, 0);
  }
}
