import * as THREE from 'three';
import type { FieldLook } from './FieldLook.js';
import { FENCE_HEIGHT, FOUL_ANGLE, feet, fenceLine, fenceReach } from './field.js';

const DEGREE = Math.PI / 180;
/** Down the lines, the power alleys, the gaps and straight-away centre, in degrees off centre from first base round to third. */
const MARKER_ANGLES = [-45, -30, -15, 0, 15, 30, 45];
const DIGIT_HEIGHT = FENCE_HEIGHT * 0.58;
const DIGIT_WIDTH = DIGIT_HEIGHT * 0.62;
const POLE_CLEARANCE = 1.5;
const LABEL_GAP = 3;
const CELL_WIDTH = 96;
const CELL_HEIGHT = 160;
const INK = '#f4f1e6';

function digitAtlas(background: string, ink: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = CELL_WIDTH * 10;
  canvas.height = CELL_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = ink;
    ctx.font = `bold ${CELL_HEIGHT * 0.86}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let digit = 0; digit < 10; digit++) ctx.fillText(String(digit), CELL_WIDTH * (digit + 0.5), CELL_HEIGHT * 0.54, CELL_WIDTH * 0.84);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Walks the fence line by distance along it, giving the point on the wall and the normal pointing back into the field. */
class WallPath {
  private readonly lengths: number[] = [0];

  constructor(private readonly points: THREE.Vector2[]) {
    for (let n = 1; n < points.length; n++) {
      const from = points[n - 1];
      const to = points[n];
      this.lengths.push((this.lengths[n - 1] ?? 0) + (from && to ? from.distanceTo(to) : 0));
    }
  }

  get length(): number {
    return this.lengths[this.lengths.length - 1] ?? 0;
  }

  /** How far along the wall it is to where the direction `angle` meets it. */
  along(angle: number): number {
    for (let n = 1; n < this.points.length; n++) {
      const from = this.points[n - 1];
      const to = this.points[n];
      if (!from || !to) continue;
      const a = Math.atan2(from.x, from.y);
      const b = Math.atan2(to.x, to.y);
      if (angle < Math.min(a, b) || angle > Math.max(a, b)) continue;
      const t = b === a ? 0 : (angle - a) / (b - a);
      return (this.lengths[n - 1] ?? 0) + t * from.distanceTo(to);
    }
    return angle < 0 ? 0 : this.length;
  }

  at(distance: number, inset: number): THREE.Vector2 {
    const s = THREE.MathUtils.clamp(distance, 0, this.length);
    let n = 1;
    while (n < this.points.length - 1 && (this.lengths[n] ?? 0) < s) n++;
    const from = this.points[n - 1] ?? new THREE.Vector2();
    const to = this.points[n] ?? from;
    const span = (this.lengths[n] ?? 0) - (this.lengths[n - 1] ?? 0);
    const point = from.clone().lerp(to, span > 0 ? (s - (this.lengths[n - 1] ?? 0)) / span : 0);
    const inward = new THREE.Vector2(from.y - to.y, to.x - from.x).normalize();
    if (inward.dot(point) > 0) inward.negate();
    return point.addScaledVector(inward, inset);
  }
}

/**
 * The distance to the wall painted on its face at each foul line, power alley, gap and centre, read from the live field
 * shape and rounded to the foot; a gap reading the same as both its neighbours is left off. One mesh, one digit atlas.
 */
export function fenceNumbers(look: FieldLook, thickness: number): THREE.Mesh {
  const wall = new WallPath(fenceLine());
  const inset = thickness / 2 + 0.03;
  const bottom = (FENCE_HEIGHT - DIGIT_HEIGHT) / 2;
  const top = bottom + DIGIT_HEIGHT;
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  let previous = -Infinity;
  const readings = MARKER_ANGLES.map((degrees) => String(feet(fenceReach(Math.sin(degrees * DEGREE), Math.cos(degrees * DEGREE)))));

  MARKER_ANGLES.forEach((degrees, index) => {
    const angle = degrees * DEGREE;
    const label = readings[index] ?? '';
    const between = index > 0 && index < MARKER_ANGLES.length - 1 && degrees !== 0;
    if (between && readings[index - 1] === label && readings[index + 1] === label) return;
    const width = label.length * DIGIT_WIDTH;
    const pole = Math.abs(angle) >= FOUL_ANGLE - 1e-6;
    const centre = wall.along(angle) + (pole ? -Math.sign(angle) * (width / 2 + POLE_CLEARANCE) : 0);
    const start = centre - width / 2;
    if (start < previous + LABEL_GAP) return;
    previous = start + width;

    for (let k = 0; k < label.length; k++) {
      const digit = Number(label[label.length - 1 - k]);
      const right = wall.at(start + k * DIGIT_WIDTH, inset);
      const left = wall.at(start + (k + 1) * DIGIT_WIDTH, inset);
      const facing = new THREE.Vector2(left.y - right.y, right.x - left.x).normalize();
      const u0 = digit / 10;
      const u1 = (digit + 1) / 10;
      const corners: [THREE.Vector2, number, number, number][] = [
        [left, bottom, u0, 0],
        [right, bottom, u1, 0],
        [right, top, u1, 1],
        [left, bottom, u0, 0],
        [right, top, u1, 1],
        [left, top, u0, 1],
      ];
      for (const [point, y, u, v] of corners) {
        position.push(point.x, y, point.y);
        normal.push(facing.x, 0, facing.y);
        uv.push(u, v);
      }
    }
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const material = new THREE.MeshStandardMaterial({
    map: digitAtlas(look.fence, look.capGlow ? look.cap : INK),
    roughness: look.padded ? 0.95 : 0.7,
    emissive: look.capGlow ?? '#000000',
    emissiveMap: look.capGlow ? digitAtlas('#000000', '#ffffff') : null,
    emissiveIntensity: look.capGlow ? 1.2 : 0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = false;
  return mesh;
}
