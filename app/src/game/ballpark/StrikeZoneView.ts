import * as THREE from 'three';
import { CONTACT_Z } from './field.js';
import { BatShape } from './BatShape.js';
import { BALL_RADIUS } from './flight.js';
import { ZONE } from './zone.js';

const ON_TOP = 20;
const METER_GAP = 0.08;
const METER_WIDTH = 0.045;
const METER_BORDER = 0.008;
const WEAK = new THREE.Color('#6fb39d');
const FULL = new THREE.Color('#f2c14e');

function overlay(color: string, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide });
}

/** The outline of the bat from knob to tip in the contact plane, with the tip toward -X like the batter's barrel. */
function batOutline(shape: BatShape, from: number, to: number): THREE.ShapeGeometry {
  const steps = 24;
  const along = Array.from({ length: steps + 1 }, (_, n) => from + ((to - from) * n) / steps);
  const top = along.map((s) => new THREE.Vector2(-s, shape.radius(s)));
  const bottom = along.map((s) => new THREE.Vector2(-s, -shape.radius(s))).reverse();
  return new THREE.ShapeGeometry(new THREE.Shape([...top, ...bottom]));
}

/** What the batter sees over the plate: the zone, the aimed bat, the pitch marker and the power meter on the zone's -X side, its right from behind the plate. */
export class StrikeZoneView {
  readonly group = new THREE.Group();
  private readonly bat = new THREE.Group();
  private readonly marker = new THREE.Group();
  private readonly barrel = new THREE.Mesh(new THREE.BufferGeometry(), overlay('#d7a965', 0.55));
  private readonly hands = new THREE.Mesh(new THREE.BufferGeometry(), overlay('#26282b', 0.6));
  private readonly sweet = new THREE.Mesh(new THREE.BufferGeometry(), overlay('#f2c14e', 0.95));
  private readonly powerMaterial = overlay(WEAK.getStyle(), 0.95);
  private readonly powerBar: THREE.Mesh;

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

    const { barrel, hands, sweet } = this;
    this.setBat(new BatShape());
    this.bat.add(barrel, hands, sweet);

    const ring = new THREE.Mesh(new THREE.RingGeometry(BALL_RADIUS * 0.82, BALL_RADIUS, 24), overlay('#1b1c1a', 0.9));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(BALL_RADIUS * 0.82, 24), overlay('#f7f4ec', 0.85));
    this.marker.add(fill, ring);

    const height = top - bottom;
    const track = new THREE.Mesh(
      new THREE.PlaneGeometry(METER_WIDTH + 2 * METER_BORDER, height + 2 * METER_BORDER).translate(0, height / 2, 0),
      overlay('#151614', 0.6),
    );
    this.powerBar = new THREE.Mesh(new THREE.PlaneGeometry(METER_WIDTH, height).translate(0, height / 2, 0), this.powerMaterial);
    const meter = new THREE.Group();
    meter.position.set(left - METER_GAP - METER_WIDTH / 2, bottom, 0);
    meter.add(track, this.powerBar);

    for (const object of [outline, barrel, hands, sweet, fill, ring]) object.renderOrder = ON_TOP;
    track.renderOrder = ON_TOP - 2;
    this.powerBar.renderOrder = ON_TOP - 1;
    sweet.renderOrder = ON_TOP + 1;
    ring.renderOrder = ON_TOP + 2;
    fill.renderOrder = ON_TOP + 2;
    this.group.position.z = CONTACT_Z;
    this.group.add(meter, outline, this.bat, this.marker);
    this.setPower(null);
    this.group.visible = false;
    this.marker.visible = false;
  }

  setVisible(visible: boolean) {
    this.group.visible = visible;
  }

  setBat(shape: BatShape) {
    for (const mesh of [this.barrel, this.hands, this.sweet]) mesh.geometry.dispose();
    this.barrel.geometry = batOutline(shape, shape.hands, shape.tip);
    this.hands.geometry = batOutline(shape, shape.knob, shape.hands);
    this.sweet.geometry = new THREE.PlaneGeometry(0.006, shape.radius(0) * 2);
  }

  /** aim is the sweet spot's (x, height) on the contact plane. */
  setAim(aim: THREE.Vector2) {
    this.bat.position.set(aim.x, aim.y, 0);
  }

  /** Fills the meter from the bottom; null while no swing is being loaded. */
  setPower(power: number | null) {
    const value = power ?? 0;
    this.powerBar.visible = value > 0;
    this.powerBar.scale.y = Math.max(value, 0.001);
    this.powerMaterial.color.lerpColors(WEAK, FULL, value);
  }

  showMarker(at: THREE.Vector3 | null) {
    this.marker.visible = at !== null;
    if (at) this.marker.position.set(at.x, at.y, 0);
  }
}
