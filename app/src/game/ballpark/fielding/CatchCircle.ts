import * as THREE from 'three';
import type { HitResult } from '../HitResult.js';
import type { CatchZone } from './CatchZone.js';
import type { PlayState } from './PlayState.js';
import type { ZoneSpec } from './ZoneSpec.js';

const EDGE = 0.06;

/** The catch circle for a batted ball from a zone spec, centered on the ground where it first lands. */
export function catchZoneFor(result: HitResult, spec: ZoneSpec | null): CatchZone | null {
  const landing = result.path[result.landing];
  if (!spec || !landing) return null;
  return { center: landing.clone().setY(0), radius: spec.radius, reach: spec.reach, delay: spec.delay };
}

/**
 * The play's catch circle on the ground, in field space, from its delay after contact until the ball is held or
 * lands: an outline that thickens into a solid disc as it shrinks toward the ball's size.
 */
export class CatchCircle {
  readonly group = new THREE.Group();
  private readonly material = new THREE.MeshBasicMaterial({ color: '#f2c14e', fog: false, side: THREE.DoubleSide });
  private radius = -1;

  constructor() {
    this.group.visible = false;
  }

  update(play: PlayState | null) {
    const zone = play?.zone;
    const showing = !!play && !!zone && play.contactAt !== null && play.ball.holder === null && !play.landed && play.clock - play.contactAt >= zone.delay;
    this.group.visible = showing;
    if (!showing || !zone) return;
    this.group.position.set(zone.center.x, 0.04, zone.center.z);
    if (zone.radius === this.radius) return;
    this.radius = zone.radius;
    for (const child of [...this.group.children]) {
      this.group.remove(child);
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    }
    const inner = Math.max(0, zone.radius - Math.max(EDGE, zone.radius * 0.12));
    this.group.add(new THREE.Mesh(new THREE.RingGeometry(inner, zone.radius, 48).rotateX(-Math.PI / 2), this.material));
  }
}
