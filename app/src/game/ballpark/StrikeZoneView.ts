import * as THREE from 'three';
import { CONTACT_Z } from './field.js';
import { BALL_RADIUS } from './flight.js';
import { BAT_HANDS, BAT_KNOB, BAT_TIP, batRadius } from './swing.js';
import { ZONE } from './zone.js';

const ON_TOP = 20;

function overlay(color: string, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide });
}

/** The outline of the bat from knob to tip in the contact plane, with the tip toward -X like the batter's barrel. */
function batOutline(from: number, to: number): THREE.ShapeGeometry {
  const steps = 24;
  const along = Array.from({ length: steps + 1 }, (_, n) => from + ((to - from) * n) / steps);
  const top = along.map((s) => new THREE.Vector2(-s, batRadius(s)));
  const bottom = along.map((s) => new THREE.Vector2(-s, -batRadius(s))).reverse();
  return new THREE.ShapeGeometry(new THREE.Shape([...top, ...bottom]));
}

/** What the batter sees over the plate: the zone's outline, the aimed bat and where the pitch crossed. */
export class StrikeZoneView {
  readonly group = new THREE.Group();
  private readonly bat = new THREE.Group();
  private readonly marker = new THREE.Group();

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

    const barrel = new THREE.Mesh(batOutline(BAT_HANDS, BAT_TIP), overlay('#d7a965', 0.75));
    const hands = new THREE.Mesh(batOutline(BAT_KNOB, BAT_HANDS), overlay('#26282b', 0.75));
    const sweet = new THREE.Mesh(new THREE.PlaneGeometry(0.006, batRadius(0) * 2), overlay('#f2c14e', 0.95));
    this.bat.add(barrel, hands, sweet);

    const ring = new THREE.Mesh(new THREE.RingGeometry(BALL_RADIUS * 0.82, BALL_RADIUS, 24), overlay('#1b1c1a', 0.9));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(BALL_RADIUS * 0.82, 24), overlay('#f7f4ec', 0.85));
    this.marker.add(fill, ring);

    for (const object of [outline, barrel, hands, sweet, fill, ring]) object.renderOrder = ON_TOP;
    sweet.renderOrder = ON_TOP + 1;
    ring.renderOrder = ON_TOP + 2;
    fill.renderOrder = ON_TOP + 2;
    this.group.position.z = CONTACT_Z;
    this.group.add(outline, this.bat, this.marker);
    this.group.visible = false;
    this.marker.visible = false;
  }

  setVisible(visible: boolean) {
    this.group.visible = visible;
  }

  /** aim is the sweet spot's (x, height) on the contact plane. */
  setAim(aim: THREE.Vector2) {
    this.bat.position.set(aim.x, aim.y, 0);
  }

  showMarker(at: THREE.Vector3 | null) {
    this.marker.visible = at !== null;
    if (at) this.marker.position.set(at.x, at.y, 0);
  }
}
