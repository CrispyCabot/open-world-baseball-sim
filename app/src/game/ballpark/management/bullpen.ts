import type { StadiumTier } from '@owbs/shared';
import * as THREE from 'three';
import { BULLPEN_BACK, BULLPEN_END, BULLPEN_HALF, BULLPEN_MOUND_HEIGHT, BULLPEN_RUBBER, bullpenSpot } from '../../training/bullpenLayout.js';
import type { TrainingSpot } from '../../training/TrainingSpot.js';
import { chainLinkTexture, signTexture } from './canvases.js';
import type { ParkBuilder } from './ParkBuilder.js';
import { TIER_LOOKS } from './tiers.js';

const LINK_TILE = 0.16;
const MOUND_Z = BULLPEN_RUBBER - 0.45;
const MOUND_TOP = 1.5;
const MOUND_FOOT = 2.6;
const BACKSTOP_HEIGHT = 3.2;
const WALL_HEIGHT = { chainLink: 1.6, padded: 1.2, glass: 1.4 };
const BENCH = { x0: BULLPEN_HALF - 0.55, x1: BULLPEN_HALF - 0.1, z0: 1.8, z1: 6.2 };

function flat(b: ParkBuilder, frame: THREE.Group, material: THREE.Material, radius: number, y: number, z: number) {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 28).rotateX(-Math.PI / 2), material);
  disc.position.set(0, y, z);
  b.add(disc, frame, false);
}

function ring(b: ParkBuilder, frame: THREE.Group, material: THREE.Material, radius: number, z: number) {
  const band = new THREE.Mesh(new THREE.RingGeometry(radius, radius + 0.12, 40).rotateX(-Math.PI / 2), material);
  band.position.set(0, 0.035, z);
  b.add(band, frame, false);
}

/** A see-through panel standing in the frame, facing local +Z unless turned, its texture tiled at a fixed size. */
function panel(b: ParkBuilder, frame: THREE.Group, material: THREE.Material, x: number, y: number, z: number, w: number, h: number, turn: number, tile: number) {
  const geometry = new THREE.PlaneGeometry(w, h);
  const uv = geometry.getAttribute('uv');
  for (let n = 0; n < uv.count; n++) uv.setXY(n, (uv.getX(n) * w) / tile, (uv.getY(n) * h) / tile);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = turn;
  b.add(mesh, frame, false);
}

/**
 * The bullpen: a walled lane with a regulation mound and plate, a backstop behind the catcher and the open end past
 * the mound to walk in by. The tier's `BullpenStyle` dresses it; returns the mound's training spot.
 */
export function buildBullpen(b: ParkBuilder, tier: StadiumTier): TrainingSpot[] {
  const { spots, facilities: style, field, bullpenStyle: look } = TIER_LOOKS[tier];
  const spot = spots.bullpen;
  const frame = b.frame(spot.x, spot.z, spot.turn);
  const dirt = b.paint(field.dirt, 1);
  const chalk = b.paint('#f4f1e8', 0.6);
  const posts = b.paint(style.frame, 0.5, 0.4);
  const pad = b.paint(look.pad, 0.55);
  const glow = style.glow ? b.glow(style.glow) : null;
  const length = BULLPEN_END - BULLPEN_BACK;
  const middle = (BULLPEN_BACK + BULLPEN_END) / 2;

  b.box(look.lane === 'grass' ? b.paint(style.turf, 1) : dirt, 0, 0.01, middle, BULLPEN_HALF * 2, 0.02, length, 0, frame, false);
  flat(b, frame, dirt, 1.3, 0.022, 0);
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(MOUND_TOP, MOUND_FOOT, BULLPEN_MOUND_HEIGHT, 28), dirt);
  mound.position.set(0, BULLPEN_MOUND_HEIGHT / 2, MOUND_Z);
  b.add(mound, frame);
  b.solidIn(frame, -MOUND_TOP, MOUND_TOP, 0, BULLPEN_MOUND_HEIGHT, MOUND_Z - MOUND_TOP, MOUND_Z + MOUND_TOP);
  b.box(chalk, 0, BULLPEN_MOUND_HEIGHT + 0.01, BULLPEN_RUBBER, 0.61, 0.03, 0.15, 0, frame, false);
  b.box(chalk, 0, 0.03, -0.1, 0.43, 0.02, 0.43, 0, frame, false);
  if (look.glow && glow) {
    ring(b, frame, glow, MOUND_FOOT, MOUND_Z);
    ring(b, frame, glow, 1.3, 0);
  }

  const height = WALL_HEIGHT[look.walls];
  const link = new THREE.MeshStandardMaterial({ map: chainLinkTexture(), color: '#c4c9cd', roughness: 0.5, metalness: 0.6, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const net = new THREE.MeshStandardMaterial({ color: style.net, roughness: 0.9, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  const glass = new THREE.MeshStandardMaterial({ color: '#bfefff', emissive: style.glow ?? '#000000', emissiveIntensity: 0.15, roughness: 0.1, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
  for (const side of [-1, 1]) {
    const x = side * BULLPEN_HALF;
    if (look.walls === 'padded') {
      b.box(b.paint(style.wall), x, (height - 0.15) / 2, middle, 0.25, height - 0.15, length, 0, frame);
      b.box(pad, x, height - 0.075, middle, 0.32, 0.15, length, 0, frame);
    } else {
      panel(b, frame, look.walls === 'glass' ? glass : link, x, height / 2, middle, length, height, Math.PI / 2, look.walls === 'glass' ? length : LINK_TILE);
      const count = Math.ceil(length / 3.2);
      for (let n = 0; n <= count; n++) b.box(posts, x, height / 2, BULLPEN_BACK + (length * n) / count, 0.08, height, 0.08, 0, frame);
      b.box(glow ?? posts, x, height, middle, 0.08, 0.06, length, 0, frame, false);
    }
    b.solidIn(frame, x - 0.13, x + 0.13, 0, height, BULLPEN_BACK, BULLPEN_END);
  }

  const backstop = look.backstop === 'glass' ? glass : look.backstop === 'net' ? net : link;
  panel(b, frame, backstop, 0, BACKSTOP_HEIGHT / 2, BULLPEN_BACK, BULLPEN_HALF * 2, BACKSTOP_HEIGHT, 0, look.backstop === 'chainLink' ? LINK_TILE : BULLPEN_HALF * 2);
  for (const side of [-1, 1]) b.box(posts, side * BULLPEN_HALF, BACKSTOP_HEIGHT / 2, BULLPEN_BACK, 0.12, BACKSTOP_HEIGHT, 0.12, 0, frame);
  b.box(glow ?? posts, 0, BACKSTOP_HEIGHT, BULLPEN_BACK, BULLPEN_HALF * 2, 0.08, 0.08, 0, frame, false);
  b.solidIn(frame, -BULLPEN_HALF, BULLPEN_HALF, 0, BACKSTOP_HEIGHT, BULLPEN_BACK - 0.1, BULLPEN_BACK + 0.1);

  if (look.bench !== 'none') {
    const seat = look.bench === 'padded' ? pad : b.paint('#8a5a35', 0.8);
    const { x0, x1, z0, z1 } = BENCH;
    b.box(seat, (x0 + x1) / 2, 0.42, (z0 + z1) / 2, x1 - x0, 0.08, z1 - z0, 0, frame);
    for (const z of [z0 + 0.2, z1 - 0.2]) b.box(posts, (x0 + x1) / 2, 0.19, z, x1 - x0 - 0.1, 0.38, 0.06, 0, frame);
    b.solidIn(frame, x0, x1, 0, 0.46, z0, z1);
    if (look.roof) {
      const top = 2.4;
      b.box(b.paint(style.roof, 0.6), BULLPEN_HALF - 0.45, top, (z0 + z1) / 2, 0.9, 0.08, z1 - z0 + 0.4, 0, frame);
      if (glow) b.box(glow, BULLPEN_HALF - 0.9, top - 0.05, (z0 + z1) / 2, 0.04, 0.04, z1 - z0 + 0.4, 0, frame, false);
      for (const z of [z0 - 0.1, z1 + 0.1]) b.box(posts, BULLPEN_HALF - 0.1, top / 2, z, 0.1, top, 0.1, 0, frame);
    }
  }

  if (look.sign !== 'none') {
    const y = BACKSTOP_HEIGHT + 0.55;
    const texture = signTexture('BULLPEN', look.sign === 'hologram' ? '#00000000' : style.trim, '#f4f1e8', style.font);
    const face = b.face(texture, 0, y, BULLPEN_BACK + 0.05, 3, 0.75, frame, look.sign === 'painted');
    if (look.sign === 'hologram' && face.material instanceof THREE.MeshBasicMaterial) {
      face.material.transparent = true;
      face.material.blending = THREE.AdditiveBlending;
      face.material.depthWrite = false;
      face.material.color.set(style.glow ?? '#7ff6ff');
    } else b.box(posts, 0, y, BULLPEN_BACK, 3.1, 0.85, 0.06, 0, frame);
  }
  return [bullpenSpot(spot)];
}
