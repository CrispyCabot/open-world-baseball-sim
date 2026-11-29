import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { between, createRandom, type Random } from '../random.js';

export const TREE_KINDS = ['broadleaf', 'conifer', 'birch', 'palm'] as const;
export type TreeKind = (typeof TREE_KINDS)[number];
/** Where a tree stands, which decides what kinds grow there. */
export type TreeSetting = 'street' | 'park' | 'forest';

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);
const KIND_WEIGHTS: Record<TreeSetting, Record<TreeKind, number>> = {
  street: { broadleaf: 0.5, conifer: 0.14, birch: 0.24, palm: 0.12 },
  park: { broadleaf: 0.55, conifer: 0.25, birch: 0.2, palm: 0 },
  forest: { broadleaf: 0.38, conifer: 0.5, birch: 0.12, palm: 0 },
};

function noise(x: number, y: number, z: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function painted(geometry: THREE.BufferGeometry, color: (y: number, index: number) => THREE.Color): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  for (let n = 0; n < position.count; n++) color(position.getY(n), n).toArray(colors, n * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (geometry.getAttribute('uv')) geometry.deleteAttribute('uv');
  return geometry;
}

/** A smooth, lumpy ball of leaves. */
function lobe(radius: number, x: number, y: number, z: number, detail: number, stretch = 1): THREE.BufferGeometry {
  const ball = new THREE.IcosahedronGeometry(1, detail);
  ball.deleteAttribute('normal');
  ball.deleteAttribute('uv');
  const geometry = mergeVertices(ball);
  const position = geometry.getAttribute('position');
  for (let n = 0; n < position.count; n++) {
    const px = position.getX(n);
    const py = position.getY(n);
    const pz = position.getZ(n);
    const bump = 1 + 0.32 * (noise(px + x, py + y, pz + z) - 0.5);
    position.setXYZ(n, x + px * radius * bump, y + py * radius * bump * stretch, z + pz * radius * bump);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Darkens a crown towards its underside, so it reads as a solid mass from below. */
function shaded(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox ?? new THREE.Box3();
  const span = Math.max(0.01, box.max.y - box.min.y);
  const color = new THREE.Color();
  return painted(geometry, (y) => color.setScalar(THREE.MathUtils.lerp(0.5, 1, Math.pow((y - box.min.y) / span, 0.8))));
}

function trunk(bottom: number, top: number, height: number, segments: number, color: (y: number, index: number) => THREE.Color, rows = 1): THREE.BufferGeometry {
  return painted(new THREE.CylinderGeometry(top, bottom, height, segments, rows, true).translate(0, height / 2, 0), color);
}

function branch(length: number, radius: number, y: number, lean: number, turn: number, color: (y: number, index: number) => THREE.Color): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(radius * 0.6, radius, length, 5, 1, true).translate(0, length / 2, 0);
  geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, turn, lean)));
  return painted(geometry.translate(0, y, 0), color);
}

function solid(hex: string): () => THREE.Color {
  const color = new THREE.Color(hex);
  return () => color;
}

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const geometry = mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)));
  for (const part of parts) part.dispose();
  if (!geometry) throw new Error('tree parts would not merge');
  return geometry;
}

function broadleaf() {
  const bark = solid('#5b4430');
  return {
    trunk: merged([trunk(0.22, 0.14, 3, 7, bark), branch(1.1, 0.08, 2.1, 0.8, 0.4, bark), branch(1, 0.07, 2.4, -0.75, 2.2, bark)]),
    crown: shaded(merged([lobe(1.65, 0, 3.75, 0, 1), lobe(1.15, 0.95, 3.2, 0.35, 0), lobe(1.2, -0.75, 3.35, -0.5, 0), lobe(1, 0.1, 4.55, -0.3, 0)])),
  };
}

function conifer() {
  const tiers: THREE.BufferGeometry[] = [];
  [
    [1.75, 2.1, 1.0],
    [1.4, 1.9, 2.05],
    [1.05, 1.7, 3.0],
    [0.65, 1.5, 3.85],
  ].forEach(([radius, height, base], n) => {
    const cone = new THREE.ConeGeometry(radius, height, 8, 1);
    cone.rotateY(n * 0.4);
    tiers.push(cone.translate(0, (base ?? 0) + (height ?? 0) / 2, 0));
  });
  return {
    trunk: trunk(0.2, 0.12, 1.6, 6, solid('#4a3626')),
    crown: shaded(merged(tiers)),
  };
}

function birch() {
  const white = new THREE.Color('#e9e5dc');
  const mark = new THREE.Color('#2b2724');
  const bark = (y: number, index: number) => (noise(index, y, 3.1) < 0.22 ? mark : white);
  return {
    trunk: merged([trunk(0.14, 0.09, 4.2, 7, bark, 5), branch(0.9, 0.05, 2.9, 0.65, 1.1, bark)]),
    crown: shaded(merged([lobe(1.05, 0, 4.2, 0, 1, 1.45), lobe(0.8, 0.35, 5.3, 0.15, 0, 1.3), lobe(0.75, -0.45, 3.6, -0.2, 0)])),
  };
}

/** A curved, ringed trunk and a head of drooping fronds. */
function palm() {
  const rings = 7;
  const sides = 6;
  const height = 5.4;
  const lean = 0.9;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const light = new THREE.Color('#9a8566');
  const dark = new THREE.Color('#6f5d45');
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const radius = THREE.MathUtils.lerp(0.2, 0.13, t);
    for (let s = 0; s <= sides; s++) {
      const angle = (s / sides) * Math.PI * 2;
      positions.push(lean * t * t + Math.cos(angle) * radius, height * t, Math.sin(angle) * radius);
      (r % 2 ? dark : light).toArray(colors, colors.length);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < sides; s++) {
      const a = r * (sides + 1) + s;
      const b = a + sides + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const stem = new THREE.BufferGeometry();
  stem.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  stem.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  stem.setIndex(indices);
  stem.computeVertexNormals();

  const fronds: number[] = [];
  const top = new THREE.Vector3(lean, height, 0);
  const steps = [0, 0.3, 0.65, 1];
  const count = 9;
  for (let k = 0; k < count; k++) {
    const angle = (k / count) * Math.PI * 2 + noise(k, 1, 2) * 0.4;
    const along = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const across = new THREE.Vector3().crossVectors(UP, along).normalize();
    const length = 2.3 + noise(k, 5, 1) * 0.6;
    const point = (s: number, side: number) => {
      const width = 0.08 + 0.42 * Math.sin(Math.PI * Math.min(1, s * 1.15));
      return top
        .clone()
        .addScaledVector(along, length * s)
        .addScaledVector(across, side * width)
        .add(new THREE.Vector3(0, 0.55 * s - 1.5 * s * s + Math.abs(side) * 0.06, 0));
    };
    for (let n = 0; n < steps.length - 1; n++) {
      const s0 = steps[n] ?? 0;
      const s1 = steps[n + 1] ?? 1;
      for (const [a, b, c] of [
        [point(s0, -1), point(s1, -1), point(s0, 1)],
        [point(s0, 1), point(s1, -1), point(s1, 1)],
      ] as const) fronds.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    }
  }
  const leaves = new THREE.BufferGeometry();
  leaves.setAttribute('position', new THREE.Float32BufferAttribute(fronds, 3));
  leaves.computeVertexNormals();
  return { trunk: stem, crown: shaded(leaves) };
}

const BUILDERS: Record<TreeKind, () => { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry }> = { broadleaf, conifer, birch, palm };

function chooseKind(random: Random, setting: TreeSetting): TreeKind {
  const weights = KIND_WEIGHTS[setting];
  let roll = random() * TREE_KINDS.reduce((sum, kind) => sum + weights[kind], 0);
  for (const kind of TREE_KINDS) {
    roll -= weights[kind];
    if (roll < 0) return kind;
  }
  return 'broadleaf';
}

function leafColor(random: Random, kind: TreeKind, out: THREE.Color): THREE.Color {
  switch (kind) {
    case 'broadleaf':
      if (random() < 0.07) return out.setHSL(between(random, 0.03, 0.1), 0.6, between(random, 0.36, 0.44));
      return out.setHSL(between(random, 0.22, 0.31), between(random, 0.38, 0.52), between(random, 0.26, 0.36));
    case 'conifer':
      return out.setHSL(between(random, 0.3, 0.37), between(random, 0.3, 0.42), between(random, 0.17, 0.24));
    case 'birch':
      return out.setHSL(between(random, 0.19, 0.25), between(random, 0.45, 0.58), between(random, 0.36, 0.44));
    case 'palm':
      return out.setHSL(between(random, 0.22, 0.28), between(random, 0.45, 0.55), between(random, 0.3, 0.36));
  }
}

/**
 * Every tree in the city as a few instanced meshes, one trunk and one crown per kind. Indices are the order the
 * spots were given in, so a tree can be hidden by the same index as its collider.
 */
export class Trees {
  readonly meshes: THREE.InstancedMesh[] = [];
  private readonly slots: { trunk: THREE.InstancedMesh; crown: THREE.InstancedMesh; index: number }[] = [];
  private readonly dirty = new Set<THREE.InstancedMesh>();

  constructor(spots: readonly THREE.Vector3[], settings: readonly TreeSetting[], seed: number) {
    const bark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const leaves = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    const fronds = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
    const picks = spots.map((spot, n) => {
      const random = createRandom(seed + Math.round(spot.x * 7.3) * 92821 + Math.round(spot.z * 7.3) * 68917 + n);
      return { random, kind: chooseKind(random, settings[n] ?? 'street') };
    });
    const meshes = new Map<TreeKind, { trunk: THREE.InstancedMesh; crown: THREE.InstancedMesh }>();
    for (const kind of TREE_KINDS) {
      const count = picks.filter((pick) => pick.kind === kind).length;
      if (!count) continue;
      const geometry = BUILDERS[kind]();
      const pair = {
        trunk: new THREE.InstancedMesh(geometry.trunk, bark, count),
        crown: new THREE.InstancedMesh(geometry.crown, kind === 'palm' ? fronds : leaves, count),
      };
      pair.trunk.count = 0;
      pair.crown.count = 0;
      meshes.set(kind, pair);
      this.meshes.push(pair.trunk, pair.crown);
    }
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();
    picks.forEach(({ random, kind }, n) => {
      const pair = meshes.get(kind);
      const spot = spots[n];
      if (!pair || !spot) return;
      const size = between(random, 0.82, 1.22) * (kind === 'conifer' ? between(random, 1, 1.35) : 1);
      const tall = kind === 'birch' || kind === 'conifer' ? between(random, 0.95, 1.2) : between(random, 0.9, 1.08);
      rotation.setFromAxisAngle(UP, random() * Math.PI * 2);
      matrix.compose(spot, rotation, scale.set(size, size * tall, size));
      const index = pair.trunk.count++;
      pair.crown.count++;
      pair.trunk.setMatrixAt(index, matrix);
      pair.crown.setMatrixAt(index, matrix);
      pair.crown.setColorAt(index, leafColor(random, kind, color));
      this.slots.push({ ...pair, index });
    });
    for (const mesh of this.meshes) mesh.computeBoundingSphere();
  }

  hide(index: number) {
    const slot = this.slots[index];
    if (!slot) return;
    slot.trunk.setMatrixAt(slot.index, HIDDEN);
    slot.crown.setMatrixAt(slot.index, HIDDEN);
    this.dirty.add(slot.trunk).add(slot.crown);
  }

  /** Uploads the matrices changed by hide(). */
  commit() {
    for (const mesh of this.dirty) mesh.instanceMatrix.needsUpdate = true;
    this.dirty.clear();
  }
}
