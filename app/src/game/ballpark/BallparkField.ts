import * as THREE from 'three';
import { bake } from '../bake.js';
import type { FieldLook } from './FieldLook.js';
import { fenceNumbers } from './fenceNumbers.js';
import { PLAIN_POLE, buildFoulPoles } from './foulPoles.js';
import {
  BACKSTOP_HALF,
  BACKSTOP_HEIGHT,
  BACKSTOP_Z,
  BASE_PATH,
  BATTERS_BOX,
  BAT_RACK,
  BOARD,
  ENTRANCE,
  FENCE_HEIGHT,
  FENCE_RADIUS,
  FIELD_SHAPE,
  FOUL_ANGLE,
  HOME,
  INFIELD_SCALE,
  MOUND,
  fenceLine,
  foulPole,
  sideWall,
} from './field.js';

const COLLIDER_HEIGHT = 4;
const GROUND_Y = 0.012;

function material(color: string, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
}

/** Today's look: a sandlot with a green fence, a chain-link backstop and plain grass. */
export const SANDLOT_FIELD: FieldLook = {
  dirt: '#a8774f',
  infield: 'dirt',
  edgeGlow: null,
  fence: '#24452f',
  cap: '#f2c14e',
  capGlow: null,
  padded: false,
  warningTrack: false,
  stripes: null,
  net: '#3a4046',
  netOpacity: 0.35,
  backstopBase: '#24452f',
  post: '#2d3034',
  pole: PLAIN_POLE,
};

const TRACK_WIDTH = 4.5;
/** The infield's dirt on a regulation infield, in metres; each scales with the infield in use. */
const INFIELD_ARC = 29;
const DIRT_MOUND = 7.5;
const MOUND_TOP = 3.4;
const MOUND_FOOT = 3.9;
const MOUND_BLOCK = 2.6;
const BASE_PATH_WIDTH = 1.8;
const BASE_CUTOUT = 2.7;
const HOME_CIRCLE = 4;
const GRASS_MOUND = 5.5;
const OPENING = 3;

function stripeTexture([a, b]: [string, string]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = a;
    ctx.fillRect(0, 0, 32, 64);
    ctx.fillStyle = b;
    ctx.fillRect(32, 0, 32, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / 12, 1 / 12);
  texture.rotation = Math.PI / 4;
  return texture;
}

function boardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1f4a34';
    ctx.fillRect(0, 0, 512, 320);
    ctx.strokeStyle = '#e9e4d4';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 484, 292);
    ctx.fillStyle = '#f2c14e';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BALLPARK', 256, 104);
    ctx.fillStyle = '#e9e4d4';
    ctx.font = '34px sans-serif';
    ctx.fillText('1  Batting practice', 256, 168);
    ctx.fillText('3 to 6  Difficulty', 256, 214);
    ctx.font = '24px sans-serif';
    ctx.fillText('7  Ground balls    8  Fly balls', 256, 240);
    ctx.font = '28px sans-serif';
    ctx.fillText('Press E to choose', 256, 270);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * The field of play: the infield, the walls of the field shape in use (`FIELD_SHAPE`), the backstop, the board and,
 * until the dugouts hold the bats, the bat rack. Everything is built in field space and moved to HOME.
 */
export class BallparkField {
  readonly group = new THREE.Group();
  readonly colliders: THREE.Box3[] = [];
  /** Close the entrance and the openings in the foul territory walls while the player is carrying the bat. */
  readonly gates: THREE.Box3[] = [];
  private readonly dirt: THREE.MeshStandardMaterial;
  private readonly chalk = material('#f1eee6', { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  private readonly fence: THREE.MeshStandardMaterial;
  private readonly cap: THREE.MeshStandardMaterial;
  private readonly post: THREE.MeshStandardMaterial;
  private readonly wood = material('#8a5a35');

  constructor(
    private readonly look: FieldLook = SANDLOT_FIELD,
    rack = true,
  ) {
    this.dirt = material(look.dirt, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    this.fence = material(look.fence, { roughness: look.padded ? 0.95 : 0.7 });
    this.cap = material(look.cap, { roughness: 0.6, emissive: look.capGlow ?? '#000000', emissiveIntensity: look.capGlow ? 1.6 : 0 });
    this.post = material(look.post, { roughness: 0.5, metalness: 0.4 });
    this.buildGround();
    if (FIELD_SHAPE.centre > FENCE_RADIUS + 1) this.buildTurf(look.stripes?.[1] ?? '#5d9447');
    if (look.stripes) this.buildStripes(look.stripes);
    if (look.warningTrack) this.buildWarningTrack();
    this.buildFence();
    this.buildBackstop();
    this.buildBoard();
    if (rack) this.buildRack();
    this.gates.push(this.solid(ENTRANCE[0], BACKSTOP_Z - 0.3, ENTRANCE[1], BACKSTOP_Z + 0.3, COLLIDER_HEIGHT, false));
    this.group.position.copy(HOME);
    bake(this.group);
  }

  private solid(x0: number, z0: number, x1: number, z1: number, top: number, keep = true, bottom = 0): THREE.Box3 {
    const box = new THREE.Box3(
      new THREE.Vector3(Math.min(x0, x1) + HOME.x, bottom + HOME.y, Math.min(z0, z1) + HOME.z),
      new THREE.Vector3(Math.max(x0, x1) + HOME.x, top + HOME.y, Math.max(z0, z1) + HOME.z),
    );
    if (keep) this.colliders.push(box);
    return box;
  }

  private mesh(geometry: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, shadows = true) {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  /** A flat shape on the ground from field-space (x, z) points. */
  private patch(points: THREE.Vector2[], mat: THREE.Material, y = GROUND_Y) {
    const distinct = points.filter((point, n) => n === 0 || point.distanceTo(points[n - 1] ?? point) > 0.01);
    const shape = new THREE.Shape(distinct.map((point) => new THREE.Vector2(point.x, -point.y)));
    this.mesh(new THREE.ShapeGeometry(shape, 24).rotateX(-Math.PI / 2), mat, 0, y, 0, false);
  }

  private strip(from: THREE.Vector2, to: THREE.Vector2, width: number, mat: THREE.Material, y = GROUND_Y + 0.004) {
    const length = from.distanceTo(to);
    const strip = this.mesh(new THREE.BoxGeometry(width, 0.004, length), mat, (from.x + to.x) / 2, y, (from.y + to.y) / 2, false);
    strip.rotation.y = Math.atan2(to.x - from.x, to.y - from.y);
  }

  private buildGround() {
    const mound = new THREE.Vector2(0, MOUND);
    const reach = INFIELD_ARC * INFIELD_SCALE;
    const along = (side: number) => {
      const b = 2 * mound.y * Math.cos(FOUL_ANGLE);
      const t = (b + Math.sqrt(b * b + 4 * (reach * reach - mound.y * mound.y))) / 2;
      return new THREE.Vector2(side * Math.sin(FOUL_ANGLE) * t, Math.cos(FOUL_ANGLE) * t);
    };
    const infield = [new THREE.Vector2(0, -1)];
    const third = along(1);
    const first = along(-1);
    infield.push(third);
    const from = Math.atan2(third.x - mound.x, third.y - mound.y);
    const to = Math.atan2(first.x - mound.x, first.y - mound.y);
    for (let n = 1; n < 32; n++) {
      const angle = from + ((to - from) * n) / 32;
      infield.push(new THREE.Vector2(mound.x + Math.sin(angle) * reach, mound.y + Math.cos(angle) * reach));
    }
    infield.push(first);
    if (this.look.infield === 'grass') this.buildCutouts();
    else {
      this.patch(infield, this.dirt);
      this.patch(this.circle(0, MOUND, DIRT_MOUND * INFIELD_SCALE), this.dirt);
    }
    const path = (ENTRANCE[0] + ENTRANCE[1]) / 2;
    this.strip(new THREE.Vector2(path, BACKSTOP_Z + 1.5), new THREE.Vector2(path, BACKSTOP_Z - 3), 3, this.dirt, GROUND_Y);

    const block = MOUND_BLOCK * INFIELD_SCALE;
    this.mesh(new THREE.CylinderGeometry(MOUND_TOP * INFIELD_SCALE, MOUND_FOOT * INFIELD_SCALE, 0.25, 40), this.dirt, 0, 0.125, MOUND, false);
    this.solid(-block, MOUND - block, block, MOUND + block, 0.25);
    this.mesh(new THREE.BoxGeometry(0.9, 0.04, 0.22), this.chalk, 0, 0.26, MOUND, false);

    const plate = new THREE.Shape([
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.216, -0.216),
      new THREE.Vector2(0.216, -0.432),
      new THREE.Vector2(-0.216, -0.432),
      new THREE.Vector2(-0.216, -0.216),
    ]);
    this.mesh(new THREE.ShapeGeometry(plate).rotateX(-Math.PI / 2), this.chalk, 0, GROUND_Y + 0.01, 0, false);
    const size = 0.7;
    const base = new THREE.BoxGeometry(size, 0.1, size);
    const corner = BASE_PATH * Math.SQRT1_2;
    const inset = (size / 2) * Math.SQRT2;
    for (const [x, z] of [
      [-corner + inset, corner],
      [0, corner * 2],
      [corner - inset, corner],
    ] as const) {
      this.mesh(base, this.chalk, x, 0.05, z, false).rotation.y = Math.PI / 4;
    }

    for (const side of [-1, 1]) {
      this.strip(new THREE.Vector2(0, 0), foulPole(side), 0.08, this.chalk);
      const { x0, x1, z0, z1 } = BATTERS_BOX;
      const [a, b] = side > 0 ? [x0, x1] : [-x1, -x0];
      this.strip(new THREE.Vector2(a, z0), new THREE.Vector2(a, z1), 0.06, this.chalk);
      this.strip(new THREE.Vector2(b, z0), new THREE.Vector2(b, z1), 0.06, this.chalk);
      this.strip(new THREE.Vector2(a, z0), new THREE.Vector2(b, z0), 0.06, this.chalk);
      this.strip(new THREE.Vector2(a, z1), new THREE.Vector2(b, z1), 0.06, this.chalk);
    }
  }

  private circle(x: number, z: number, radius: number): THREE.Vector2[] {
    return Array.from({ length: 40 }, (_, n) => new THREE.Vector2(x + Math.sin((n / 40) * Math.PI * 2) * radius, z + Math.cos((n / 40) * Math.PI * 2) * radius));
  }

  /** A grass infield's dirt: the base paths, a cut-out round each base and home, and the mound. */
  private buildCutouts() {
    const corner = BASE_PATH * Math.SQRT1_2;
    const bases = [new THREE.Vector2(0, 0), new THREE.Vector2(-corner, corner), new THREE.Vector2(0, corner * 2), new THREE.Vector2(corner, corner)];
    const radius = (n: number) => (n === 0 ? HOME_CIRCLE : BASE_CUTOUT) * INFIELD_SCALE;
    bases.forEach((base, n) => {
      const next = bases[(n + 1) % bases.length] ?? base;
      this.strip(base, next, BASE_PATH_WIDTH * INFIELD_SCALE, this.dirt, GROUND_Y);
      this.patch(this.circle(base.x, base.y, radius(n)), this.dirt);
    });
    this.patch(this.circle(0, MOUND, GRASS_MOUND * INFIELD_SCALE), this.dirt);
    if (this.look.edgeGlow) this.buildEdgeGlow(this.look.edgeGlow, bases, radius);
  }

  /** A thin glowing line round each cut-out and the mound and down both edges of every base path. */
  private buildEdgeGlow(colour: string, bases: THREE.Vector2[], radius: (n: number) => number) {
    const glow = new THREE.MeshBasicMaterial({ color: colour, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const width = 0.09;
    const ring = (x: number, z: number, r: number) =>
      this.mesh(new THREE.RingGeometry(r, r + width, 48).rotateX(-Math.PI / 2), glow, x, GROUND_Y + 0.006, z, false);
    bases.forEach((base, n) => ring(base.x, base.y, radius(n)));
    ring(0, MOUND, GRASS_MOUND * INFIELD_SCALE);
    bases.forEach((base, n) => {
      const next = bases[(n + 1) % bases.length] ?? base;
      const along = next.clone().sub(base).normalize();
      const across = new THREE.Vector2(-along.y, along.x).multiplyScalar((BASE_PATH_WIDTH * INFIELD_SCALE) / 2 + width / 2);
      for (const sign of [-1, 1]) {
        const from = base.clone().addScaledVector(along, radius(n) + width).addScaledVector(across, sign);
        const to = next.clone().addScaledVector(along, -radius((n + 1) % bases.length) - width).addScaledVector(across, sign);
        this.strip(from, to, width, glow, GROUND_Y + 0.006);
      }
    });
  }

  /** Grass over everything inside the walls, for a park grown past the lot's own lawn. */
  private buildTurf(colour: string) {
    const turf = material(colour, { roughness: 1, polygonOffset: true, polygonOffsetFactor: -0.25, polygonOffsetUnits: -0.25 });
    this.patch([...sideWall(-1), ...fenceLine(), ...sideWall(1).reverse()], turf, GROUND_Y - 0.006);
  }

  /** Fair territory mowed in diagonal stripes, under the infield dirt. */
  private buildStripes(colours: [string, string]) {
    const lawn = new THREE.MeshStandardMaterial({
      map: stripeTexture(colours),
      roughness: 1,
      polygonOffset: true,
      polygonOffsetFactor: -0.5,
      polygonOffsetUnits: -0.5,
    });
    this.patch([new THREE.Vector2(0, 0), ...fenceLine()], lawn, GROUND_Y - 0.004);
  }

  /** A dirt band inside the outfield fence, so a fielder feels the wall coming. */
  private buildWarningTrack() {
    const track = material(this.look.dirt, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const line = fenceLine();
    for (let n = 0; n < line.length - 1; n++) {
      const from = line[n];
      const to = line[n + 1];
      if (!from || !to) continue;
      const along = to.clone().sub(from).normalize();
      const inward = new THREE.Vector2(-along.y, along.x);
      if (inward.dot(from.clone().add(to).multiplyScalar(-0.5)) < 0) inward.negate();
      const offset = inward.multiplyScalar(TRACK_WIDTH / 2 + 0.1);
      const overlap = along.clone().multiplyScalar(0.2);
      this.strip(from.clone().add(offset).sub(overlap), to.clone().add(offset).add(overlap), TRACK_WIDTH, track, GROUND_Y);
    }
  }

  private fenceRun(points: THREE.Vector2[], height: number, thickness = 0.12, open: (x: number, z: number) => boolean = () => false) {
    for (let n = 0; n < points.length - 1; n++) {
      const from = points[n];
      const to = points[n + 1];
      if (!from || !to || open((from.x + to.x) / 2, (from.y + to.y) / 2)) continue;
      const length = from.distanceTo(to);
      const panel = this.mesh(new THREE.BoxGeometry(length + 0.05, height, thickness), this.fence, (from.x + to.x) / 2, height / 2, (from.y + to.y) / 2);
      panel.rotation.y = Math.atan2(to.y - from.y, -(to.x - from.x)) + Math.PI;
      const top = this.mesh(new THREE.BoxGeometry(length + 0.05, 0.1, thickness + 0.06), this.cap, 0, 0, 0);
      top.position.set(panel.position.x, height + 0.05, panel.position.z);
      top.rotation.y = panel.rotation.y;
      const steps = Math.max(1, Math.ceil(length / 0.6));
      for (let s = 0; s < steps; s++) {
        const x = from.x + ((to.x - from.x) * (s + 0.5)) / steps;
        const z = from.y + ((to.y - from.y) * (s + 0.5)) / steps;
        this.solid(x - 0.35, z - 0.35, x + 0.35, z + 0.35, COLLIDER_HEIGHT);
      }
    }
  }

  private buildFence() {
    const thickness = this.look.padded ? 0.4 : 0.12;
    this.fenceRun(fenceLine(), FENCE_HEIGHT, thickness);
    this.group.add(fenceNumbers(this.look, thickness));
    const open = (x: number, z: number) => this.inOpening(x, z);
    this.fenceRun([new THREE.Vector2(ENTRANCE[1], BACKSTOP_Z), ...sideWall(1)], FENCE_HEIGHT, 0.12, open);
    this.fenceRun([new THREE.Vector2(-BACKSTOP_HALF, BACKSTOP_Z), ...sideWall(-1)], FENCE_HEIGHT, 0.12, open);
    this.buildOpenings();

    const poles = buildFoulPoles(this.look.pole, thickness);
    this.group.add(poles.group);
    const half = this.look.pole.radius;
    for (const at of poles.footprints) this.solid(at.x - half, at.y - half, at.x + half, at.y + half, this.look.pole.height);
  }

  /** True for a point of a foul territory wall that runs alongside a foul line inside one of the shape's openings. */
  private inOpening(x: number, z: number): boolean {
    const along = (Math.abs(x) + z) / Math.SQRT2;
    const off = (Math.abs(x) - z) / Math.SQRT2;
    if (Math.abs(off - FIELD_SHAPE.foulWidth) > 0.5) return false;
    return (FIELD_SHAPE.openings ?? []).some((at) => Math.abs(along - at) < OPENING / 2);
  }

  /** A post either side of each opening and a gate that shuts it while the bat is carried. */
  private buildOpenings() {
    const width = FIELD_SHAPE.foulWidth;
    const post = new THREE.BoxGeometry(0.16, FENCE_HEIGHT + 0.3, 0.16);
    for (const at of FIELD_SHAPE.openings ?? []) {
      for (const side of [-1, 1]) {
        const point = (along: number) => new THREE.Vector2((side * (along + width)) / Math.SQRT2, (along - width) / Math.SQRT2);
        for (const end of [-1, 1]) {
          const { x, y } = point(at + (end * OPENING) / 2);
          this.mesh(post, this.post, x, (FENCE_HEIGHT + 0.3) / 2, y);
        }
        const middle = point(at);
        const half = OPENING / 2 / Math.SQRT2 + 0.3;
        this.gates.push(this.solid(middle.x - half, middle.y - half, middle.x + half, middle.y + half, COLLIDER_HEIGHT, false));
      }
    }
  }

  private buildBackstop() {
    const { look } = this;
    const net = new THREE.MeshStandardMaterial({ color: look.net, transparent: true, opacity: look.netOpacity, side: THREE.DoubleSide, depthWrite: false });
    const width = BACKSTOP_HALF * 2;
    this.mesh(new THREE.PlaneGeometry(width, BACKSTOP_HEIGHT - 1), net, 0, 1 + (BACKSTOP_HEIGHT - 1) / 2, BACKSTOP_Z, false);
    this.mesh(new THREE.BoxGeometry(width, 1, 0.3), look.backstopBase === look.fence ? this.fence : material(look.backstopBase), 0, 0.5, BACKSTOP_Z);
    this.mesh(new THREE.BoxGeometry(width, 0.12, 0.12), this.post, 0, BACKSTOP_HEIGHT, BACKSTOP_Z);
    const post = new THREE.CylinderGeometry(0.07, 0.07, BACKSTOP_HEIGHT, 8);
    for (let x = -BACKSTOP_HALF; x <= BACKSTOP_HALF + 0.01; x += 4) this.mesh(post, this.post, x, BACKSTOP_HEIGHT / 2, BACKSTOP_Z);
    this.solid(-BACKSTOP_HALF, BACKSTOP_Z - 0.2, BACKSTOP_HALF, BACKSTOP_Z + 0.2, BACKSTOP_HEIGHT);
  }

  private buildBoard() {
    const facing = Math.atan2(8 - BOARD.x, -8 - BOARD.z);
    const board = new THREE.Group();
    board.position.set(BOARD.x, 0, BOARD.z);
    board.rotation.y = facing;
    const face = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 0.1), [
      this.wood,
      this.wood,
      this.wood,
      this.wood,
      new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.8 }),
      this.wood,
    ]);
    face.position.y = 2;
    board.add(face);
    for (const x of [-1.15, 1.15]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.8, 0.14), this.wood);
      leg.position.set(x, 1.4, -0.1);
      board.add(leg);
      const world = new THREE.Vector3(x, 0, -0.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), facing).add(BOARD);
      this.solid(world.x - 0.12, world.z - 0.12, world.x + 0.12, world.z + 0.12, 2.8);
    }
    board.traverse((child) => {
      if (child instanceof THREE.Mesh) child.castShadow = true;
    });
    this.group.add(board);
  }

  private buildRack() {
    const { x, z } = BAT_RACK;
    this.mesh(new THREE.BoxGeometry(1, 0.08, 0.35), this.wood, x, 0.04, z);
    this.mesh(new THREE.BoxGeometry(1, 0.1, 0.12), this.wood, x, 0.95, z - 0.12);
    for (const side of [-0.45, 0.45]) this.mesh(new THREE.BoxGeometry(0.08, 1, 0.08), this.wood, x + side, 0.5, z - 0.12);
    this.solid(x - 0.5, z - 0.2, x + 0.5, z + 0.18, 1);
  }
}
