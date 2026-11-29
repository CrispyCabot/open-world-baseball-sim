import * as THREE from 'three';

const QUARTER = Math.PI / 2;

/** Points a closed shape's faces away from its centre, so normals and culling agree whichever way it was wound. */
export function orient(geometry: THREE.BufferGeometry, center = new THREE.Vector3()): THREE.BufferGeometry {
  const index = geometry.getIndex();
  const position = geometry.getAttribute('position');
  if (!index) return geometry;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let outward = 0;
  for (let n = 0; n < index.count; n += 3) {
    a.fromBufferAttribute(position, index.getX(n));
    b.fromBufferAttribute(position, index.getX(n + 1));
    c.fromBufferAttribute(position, index.getX(n + 2));
    const normal = new THREE.Vector3().subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b));
    outward += normal.dot(a.add(b).add(c).divideScalar(3).sub(center));
  }
  if (outward < 0) {
    for (let n = 0; n < index.count; n += 3) {
      const first = index.getX(n);
      index.setX(n, index.getX(n + 2));
      index.setX(n + 2, first);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A rounded limb hanging from its joint at the origin: radii run evenly from the top (y 0) down to -length, with ball ends. */
export function limb(length: number, radii: readonly number[], segments = 7): THREE.BufferGeometry {
  const top = radii[0] ?? 0.05;
  const bottom = radii[radii.length - 1] ?? top;
  const points: THREE.Vector2[] = [new THREE.Vector2(0, -length - bottom), new THREE.Vector2(bottom * Math.SQRT1_2, -length - bottom * Math.SQRT1_2)];
  for (let n = radii.length - 1; n >= 0; n--) points.push(new THREE.Vector2(radii[n] ?? top, -length + (length * (radii.length - 1 - n)) / Math.max(1, radii.length - 1)));
  points.push(new THREE.Vector2(top * Math.SQRT1_2, top * Math.SQRT1_2), new THREE.Vector2(0, top));
  return new THREE.LatheGeometry(points, segments);
}

/** A tube through the given (radius, y) rings from bottom to top, open or closed by the rings given. */
export function lathe(rings: readonly (readonly [radius: number, y: number])[], segments: number, depth = 1): THREE.BufferGeometry {
  const geometry = new THREE.LatheGeometry(
    rings.map(([radius, y]) => new THREE.Vector2(radius, y)),
    segments,
  );
  return geometry.scale(1, 1, depth);
}

export function ellipsoid(rx: number, ry: number, rz: number, columns = 8, rows = 6): THREE.BufferGeometry {
  return new THREE.SphereGeometry(1, columns, rows).scale(rx, ry, rz);
}

/** Blends a value from the front (azimuth 0) to the sides (a quarter turn) to the back (half a turn). */
export function aroundHead(front: number, side: number, back: number): (azimuth: number) => number {
  return (azimuth) => {
    const a = Math.min(Math.PI, Math.abs(azimuth));
    if (a <= QUARTER) return THREE.MathUtils.lerp(front, side, THREE.MathUtils.smoothstep(a, 0, QUARTER));
    return THREE.MathUtils.lerp(side, back, THREE.MathUtils.smoothstep(a, QUARTER, Math.PI));
  };
}

/**
 * Part of an ellipsoid's surface: azimuth 0 faces +z, polar 0 points up. Each column runs from polar `from` to
 * `to` for its azimuth, so a hairline or a beard line can rise and fall round the head.
 */
export function patch(
  radii: THREE.Vector3,
  azimuths: readonly [number, number],
  from: (azimuth: number) => number,
  to: (azimuth: number) => number,
  columns: number,
  rows: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let col = 0; col <= columns; col++) {
    const azimuth = THREE.MathUtils.lerp(azimuths[0], azimuths[1], col / columns);
    const start = from(azimuth);
    const end = to(azimuth);
    for (let row = 0; row <= rows; row++) {
      const polar = THREE.MathUtils.lerp(start, end, row / rows);
      positions.push(radii.x * Math.sin(polar) * Math.sin(azimuth), radii.y * Math.cos(polar), radii.z * Math.sin(polar) * Math.cos(azimuth));
    }
  }
  for (let col = 0; col < columns; col++) {
    for (let row = 0; row < rows; row++) {
      const a = col * (rows + 1) + row;
      const b = a + rows + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return orient(geometry);
}

/** Squashes every vertex below y onto it, as a flat sole; returns the indices that were moved. */
export function flattenBelow(geometry: THREE.BufferGeometry, y: number): Set<number> {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const moved = new Set<number>();
  for (let n = 0; n < position.count; n++) {
    if (position.getY(n) > y) continue;
    position.setY(n, y);
    normal.setXYZ(n, 0, -1, 0);
    moved.add(n);
  }
  return moved;
}
