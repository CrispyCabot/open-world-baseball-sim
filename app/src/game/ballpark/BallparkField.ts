import * as THREE from 'three';
import { bake } from '../bake.js';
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
  FIELD_HALF_WIDTH,
  FOUL_ANGLE,
  HOME,
  MOUND,
  fenceLine,
  foulPole,
} from './field.js';

const COLLIDER_HEIGHT = 4;
const GROUND_Y = 0.012;

function material(color: string, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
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
 * The static ballpark on its city lot: a skinned dirt infield, a 250 ft fence squared off by the lot's sides,
 * the backstop, the board and the bat rack. Everything is built in field space and moved to HOME, so later upgrades (stands, lights,
 * a scoreboard) can add pieces the same way.
 */
export class BallparkField {
  readonly group = new THREE.Group();
  readonly colliders: THREE.Box3[] = [];
  /** Closes the entrance while the player is carrying the bat. */
  readonly gate: THREE.Box3;
  private readonly dirt = material('#a8774f', { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  private readonly chalk = material('#f1eee6', { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  private readonly fence = material('#24452f', { roughness: 0.7 });
  private readonly cap = material('#f2c14e', { roughness: 0.6 });
  private readonly post = material('#2d3034', { roughness: 0.5, metalness: 0.4 });
  private readonly wood = material('#8a5a35');

  constructor() {
    this.buildGround();
    this.buildFence();
    this.buildBackstop();
    this.buildBoard();
    this.buildRack();
    this.gate = this.solid(ENTRANCE[0], BACKSTOP_Z - 0.3, ENTRANCE[1], BACKSTOP_Z + 0.3, COLLIDER_HEIGHT, false);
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
    const shape = new THREE.Shape(points.map((point) => new THREE.Vector2(point.x, -point.y)));
    this.mesh(new THREE.ShapeGeometry(shape, 24).rotateX(-Math.PI / 2), mat, 0, y, 0, false);
  }

  private strip(from: THREE.Vector2, to: THREE.Vector2, width: number, mat: THREE.Material, y = GROUND_Y + 0.004) {
    const length = from.distanceTo(to);
    const strip = this.mesh(new THREE.BoxGeometry(width, 0.004, length), mat, (from.x + to.x) / 2, y, (from.y + to.y) / 2, false);
    strip.rotation.y = Math.atan2(to.x - from.x, to.y - from.y);
  }

  private buildGround() {
    const mound = new THREE.Vector2(0, MOUND);
    const reach = 29;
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
    this.patch(infield, this.dirt);
    this.patch(
      Array.from({ length: 40 }, (_, n) => new THREE.Vector2(Math.sin((n / 40) * Math.PI * 2) * 7.5, Math.cos((n / 40) * Math.PI * 2) * 7.5)),
      this.dirt,
    );
    const path = (ENTRANCE[0] + ENTRANCE[1]) / 2;
    this.strip(new THREE.Vector2(path, BACKSTOP_Z + 1.5), new THREE.Vector2(path, BACKSTOP_Z - 3), 3, this.dirt, GROUND_Y);

    this.mesh(new THREE.CylinderGeometry(3.4, 3.9, 0.25, 40), this.dirt, 0, 0.125, MOUND, false);
    this.solid(-2.6, MOUND - 2.6, 2.6, MOUND + 2.6, 0.25);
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

  private fenceRun(points: THREE.Vector2[], height: number) {
    for (let n = 0; n < points.length - 1; n++) {
      const from = points[n];
      const to = points[n + 1];
      if (!from || !to) continue;
      const length = from.distanceTo(to);
      const panel = this.mesh(new THREE.BoxGeometry(length + 0.05, height, 0.12), this.fence, (from.x + to.x) / 2, height / 2, (from.y + to.y) / 2);
      panel.rotation.y = Math.atan2(to.y - from.y, -(to.x - from.x)) + Math.PI;
      const top = this.mesh(new THREE.BoxGeometry(length + 0.05, 0.1, 0.18), this.cap, 0, 0, 0);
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
    this.fenceRun(fenceLine(), FENCE_HEIGHT);
    const corner = (side: number) => new THREE.Vector2(side * FIELD_HALF_WIDTH, BACKSTOP_Z);
    this.fenceRun([new THREE.Vector2(ENTRANCE[1], BACKSTOP_Z), corner(1), foulPole(1)], FENCE_HEIGHT);
    this.fenceRun([new THREE.Vector2(-BACKSTOP_HALF, BACKSTOP_Z), corner(-1), foulPole(-1)], FENCE_HEIGHT);

    const pole = new THREE.CylinderGeometry(0.12, 0.15, 9, 10);
    for (const side of [-1, 1]) {
      const spot = foulPole(side);
      this.mesh(pole, this.cap, spot.x - side * 0.2, 4.5, spot.y + 0.2);
    }
  }

  private buildBackstop() {
    const net = new THREE.MeshStandardMaterial({ color: '#3a4046', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
    const width = BACKSTOP_HALF * 2;
    this.mesh(new THREE.PlaneGeometry(width, BACKSTOP_HEIGHT - 1), net, 0, 1 + (BACKSTOP_HEIGHT - 1) / 2, BACKSTOP_Z, false);
    this.mesh(new THREE.BoxGeometry(width, 1, 0.3), this.fence, 0, 0.5, BACKSTOP_Z);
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
