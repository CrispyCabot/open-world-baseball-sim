import * as THREE from 'three';

/** Which colour each part of a fan takes, read by the crowd's shader; arms also lift when the crowd cheers. */
export const FAN_PARTS = { shirt: 0, skin: 1, hair: 2, arm: 3, trousers: 4 } as const;

type Face = 'top' | 'bottom' | 'sides';

/** A box's triangles with any faces the crowd never sees left out, each vertex tagged with its part. */
function box(w: number, h: number, d: number, x: number, y: number, z: number, part: number, drop: Face[], topPart = part): THREE.BufferGeometry {
  const source = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  source.translate(x, y, z);
  const position = source.getAttribute('position');
  const normal = source.getAttribute('normal');
  const positions: number[] = [];
  const normals: number[] = [];
  const parts: number[] = [];
  for (let v = 0; v < position.count; v += 3) {
    const ny = normal.getY(v);
    const face: Face = ny > 0.5 ? 'top' : ny < -0.5 ? 'bottom' : 'sides';
    if (drop.includes(face)) continue;
    for (let k = v; k < v + 3; k++) {
      positions.push(position.getX(k), position.getY(k), position.getZ(k));
      normals.push(normal.getX(k), normal.getY(k), normal.getZ(k));
      parts.push(face === 'top' ? topPart : part);
    }
  }
  source.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('fanPart', new THREE.Float32BufferAttribute(parts, 1));
  return geometry;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'fanPart']) {
    const size = name === 'fanPart' ? 1 : 3;
    const values = parts.flatMap((part) => Array.from(part.getAttribute(name).array as Float32Array));
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  }
  for (const part of parts) part.dispose();
  return geometry;
}

/** The upper body every fan shares, from the waist up, its origin at the waist; it faces +Z. */
function upperBody(): THREE.BufferGeometry[] {
  return [
    box(0.42, 0.56, 0.26, 0, 0.28, -0.02, FAN_PARTS.shirt, ['bottom']),
    box(0.22, 0.26, 0.24, 0, 0.71, 0, FAN_PARTS.skin, ['bottom'], FAN_PARTS.hair),
    ...[-1, 1].map((side) => box(0.1, 0.46, 0.12, side * 0.26, 0.29, 0, FAN_PARTS.arm, ['top', 'bottom'])),
  ];
}

/** A fan sitting on a seat at the origin, thighs out in front: 46 triangles. */
export function seatedFan(): THREE.BufferGeometry {
  return merge([...upperBody(), box(0.36, 0.14, 0.42, 0, 0.07, 0.19, FAN_PARTS.trousers, ['bottom'])]);
}

/** A standing figure, feet at the origin, for vendors and fans with no seats: 46 triangles. */
export function standingFan(): THREE.BufferGeometry {
  const body = upperBody();
  for (const part of body) part.translate(0, STANDING_WAIST, 0);
  return merge([...body, box(0.34, STANDING_WAIST, 0.2, 0, STANDING_WAIST / 2, 0, FAN_PARTS.trousers, ['bottom'])]);
}

export const STANDING_WAIST = 0.84;
