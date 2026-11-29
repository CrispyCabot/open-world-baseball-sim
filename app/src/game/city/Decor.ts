import * as THREE from 'three';
import type { BuildingFrame } from '../buildings/BuildingFrame.js';

/** Solid parts cast shadows, detail parts do not, glow parts use the lamp material. */
export type DecorLayer = 'solid' | 'detail' | 'glow';
type Point = readonly [s: number, y: number, v: number];
type Buffers = { positions: number[]; normals: number[]; colors: number[] };

const colors = new Map<string, THREE.Color>();
function color(hex: string): THREE.Color {
  let found = colors.get(hex);
  if (!found) colors.set(hex, (found = new THREE.Color(hex)));
  return found;
}

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const N = new THREE.Vector3();

/**
 * Vertex-coloured boxes, beams and quads for the outside of buildings, written in a face's frame (s across, y up,
 * v into the building, so v < 0 is out in the street) and merged into one geometry per layer.
 */
export class Decor {
  private readonly layers: Record<DecorLayer, Buffers> = {
    solid: { positions: [], normals: [], colors: [] },
    detail: { positions: [], normals: [], colors: [] },
    glow: { positions: [], normals: [], colors: [] },
  };
  private x = 0;
  private z = 0;
  private cos = 1;
  private sin = 0;

  /** Writes what follows in this frame's world place; with no frame, in local coordinates. */
  face(frame: Pick<BuildingFrame, 'x' | 'z' | 'heading'> | null): this {
    this.x = frame?.x ?? 0;
    this.z = frame?.z ?? 0;
    this.cos = Math.cos(frame?.heading ?? 0);
    this.sin = Math.sin(frame?.heading ?? 0);
    return this;
  }

  get triangles(): number {
    return Object.values(this.layers).reduce((sum, layer) => sum + layer.positions.length / 9, 0);
  }

  /** A flat four-sided patch; the winding is turned to face along `facing`, given in local axes. */
  quad(layer: DecorLayer, hex: string, a: Point, b: Point, c: Point, d: Point, facing: Point) {
    this.fan(layer, hex, [a, b, c, d], facing);
  }

  /** A flat convex polygon as a fan of triangles from its first corner. */
  fan(layer: DecorLayer, hex: string, points: readonly Point[], facing: Point) {
    const [a, b, c] = points as [Point, Point, Point];
    A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    B.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    N.crossVectors(A, B);
    const flip = N.x * facing[0] + N.y * facing[1] + N.z * facing[2] < 0;
    const length = Math.hypot(...facing) || 1;
    const nx = facing[0] / length;
    const ny = facing[1] / length;
    const nv = facing[2] / length;
    const out = this.layers[layer];
    const tint = color(hex);
    const order: Point[] = [];
    for (let n = 1; n < points.length - 1; n++) order.push(a, ...(flip ? [points[n + 1]!, points[n]!] : [points[n]!, points[n + 1]!]));
    for (const p of order) {
      out.positions.push(this.x + this.cos * p[0] + this.sin * p[2], p[1], this.z - this.sin * p[0] + this.cos * p[2]);
      out.normals.push(this.cos * nx + this.sin * nv, ny, -this.sin * nx + this.cos * nv);
      out.colors.push(tint.r, tint.g, tint.b);
    }
  }

  /** Both sides of a thin sheet, for awnings and flaps seen from above and below. */
  sheet(layer: DecorLayer, hex: string, under: string, a: Point, b: Point, c: Point, d: Point, facing: Point) {
    this.quad(layer, hex, a, b, c, d, facing);
    this.quad(layer, under, a, b, c, d, [-facing[0], -facing[1], -facing[2]]);
  }

  /** An axis-aligned box; `open` leaves out faces nobody sees: b bottom, t top, w the wall side (+v), f the front (-v), l and r the ends. */
  box(layer: DecorLayer, hex: string, s0: number, s1: number, y0: number, y1: number, v0: number, v1: number, open = 'b') {
    const q = (a: Point, b: Point, c: Point, d: Point, n: Point) => this.quad(layer, hex, a, b, c, d, n);
    if (!open.includes('f')) q([s0, y0, v0], [s1, y0, v0], [s1, y1, v0], [s0, y1, v0], [0, 0, -1]);
    if (!open.includes('w')) q([s0, y0, v1], [s1, y0, v1], [s1, y1, v1], [s0, y1, v1], [0, 0, 1]);
    if (!open.includes('t')) q([s0, y1, v0], [s1, y1, v0], [s1, y1, v1], [s0, y1, v1], [0, 1, 0]);
    if (!open.includes('b')) q([s0, y0, v0], [s1, y0, v0], [s1, y0, v1], [s0, y0, v1], [0, -1, 0]);
    if (!open.includes('l')) q([s0, y0, v0], [s0, y1, v0], [s0, y1, v1], [s0, y0, v1], [-1, 0, 0]);
    if (!open.includes('r')) q([s1, y0, v0], [s1, y1, v0], [s1, y1, v1], [s1, y0, v1], [1, 0, 0]);
  }

  /** A square bar of the given thickness from one point to another, without end caps. */
  beam(layer: DecorLayer, hex: string, from: Point, to: Point, thickness: number) {
    const axis = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
    const side = new THREE.Vector3().crossVectors(axis, Math.abs(axis.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(side, axis).normalize();
    const h = thickness / 2;
    const corners = [
      [side, up],
      [up, side.clone().negate()],
      [side.clone().negate(), up.clone().negate()],
      [up.clone().negate(), side],
    ] as const;
    for (const [normal, along] of corners) {
      const offset = (sign: number) => normal.clone().multiplyScalar(h).addScaledVector(along, sign * h);
      const [p, r] = [offset(-1), offset(1)];
      const at = (base: Point, o: THREE.Vector3): Point => [base[0] + o.x, base[1] + o.y, base[2] + o.z];
      this.quad(layer, hex, at(from, p), at(to, p), at(to, r), at(from, r), [normal.x, normal.y, normal.z]);
    }
  }

  /** An upright cylinder with a top cap. */
  cylinder(layer: DecorLayer, hex: string, s: number, v: number, y0: number, y1: number, radius: number, sides = 8, top = radius) {
    for (let n = 0; n < sides; n++) {
      const a0 = (n / sides) * Math.PI * 2;
      const a1 = ((n + 1) / sides) * Math.PI * 2;
      const mid = (a0 + a1) / 2;
      const point = (angle: number, y: number, r: number): Point => [s + Math.cos(angle) * r, y, v + Math.sin(angle) * r];
      this.quad(layer, hex, point(a0, y0, radius), point(a1, y0, radius), point(a1, y1, top), point(a0, y1, top), [Math.cos(mid), 0, Math.sin(mid)]);
    }
    if (top > 0) this.fan(layer, hex, Array.from({ length: sides }, (_, n): Point => [s + Math.cos((n / sides) * Math.PI * 2) * top, y1, v + Math.sin((n / sides) * Math.PI * 2) * top]), [0, 1, 0]);
  }

  /** One mesh per layer that has anything in it; solid meshes cast shadows. */
  meshes(material: THREE.Material, glow: THREE.Material): THREE.Mesh[] {
    return (Object.entries(this.layers) as [DecorLayer, Buffers][]).flatMap(([layer, { positions, normals, colors: tints }]) => {
      if (!positions.length) return [];
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
      const mesh = new THREE.Mesh(geometry, layer === 'glow' ? glow : material);
      mesh.castShadow = layer === 'solid';
      mesh.receiveShadow = true;
      return [mesh];
    });
  }
}
