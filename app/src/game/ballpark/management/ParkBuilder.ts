import * as THREE from 'three';
import { HOME } from '../field.js';

const CELL = 0.8;

/** Collects stadium and facility meshes in field space (moved to HOME) and their world-space colliders. */
export class ParkBuilder {
  readonly group = new THREE.Group();
  readonly colliders: THREE.Box3[] = [];
  private readonly materials = new Map<string, THREE.Material>();
  private readonly corner = new THREE.Vector3();

  constructor() {
    this.group.position.copy(HOME);
  }

  /** A lit, painted material, shared by every piece that asks for the same colour. */
  paint(color: string, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial {
    const key = `paint:${color}:${roughness}:${metalness}`;
    const found = this.materials.get(key);
    if (found instanceof THREE.MeshStandardMaterial) return found;
    const material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    this.materials.set(key, material);
    return material;
  }

  /** An unlit material for glowing trims and screens. */
  glow(color: string): THREE.MeshBasicMaterial {
    const key = `glow:${color}`;
    const found = this.materials.get(key);
    if (found instanceof THREE.MeshBasicMaterial) return found;
    const material = new THREE.MeshBasicMaterial({ color });
    this.materials.set(key, material);
    return material;
  }

  add<T extends THREE.Object3D>(object: T, parent: THREE.Object3D = this.group, shadows = true): T {
    object.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = shadows;
        child.receiveShadow = true;
      }
    });
    parent.add(object);
    return object;
  }

  /** A box by its center and size, optionally turned about Y, inside parent (the park itself by default). */
  box(material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, turn = 0, parent: THREE.Object3D = this.group, shadows = true): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    return this.add(mesh, parent, shadows);
  }

  /** An axis-aligned solid block from its extents in field space, with its collider. */
  block(material: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, collide = true): THREE.Mesh {
    const mesh = this.box(material, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);
    if (collide) this.solid(x0, x1, y0, y1, z0, z1);
    return mesh;
  }

  solid(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.Box3 {
    const box = new THREE.Box3(
      new THREE.Vector3(Math.min(x0, x1) + HOME.x, y0 + HOME.y, Math.min(z0, z1) + HOME.z),
      new THREE.Vector3(Math.max(x0, x1) + HOME.x, y1 + HOME.y, Math.max(z0, z1) + HOME.z),
    );
    this.colliders.push(box);
    return box;
  }

  /** Colliders for a box given in a turned frame's own space, cut into cells (0.8 m by default) so the boxes hug it. */
  solidIn(frame: THREE.Object3D, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, cell = CELL) {
    frame.updateMatrix();
    const nx = Math.max(1, Math.ceil((x1 - x0) / cell));
    const nz = Math.max(1, Math.ceil((z1 - z0) / cell));
    const sx = (x1 - x0) / nx;
    const sz = (z1 - z0) / nz;
    const turn = frame.rotation.y;
    const halfX = (Math.abs(Math.cos(turn)) * sx + Math.abs(Math.sin(turn)) * sz) / 2;
    const halfZ = (Math.abs(Math.sin(turn)) * sx + Math.abs(Math.cos(turn)) * sz) / 2;
    for (let i = 0; i < nx; i++) {
      for (let k = 0; k < nz; k++) {
        this.corner.set(x0 + (i + 0.5) * sx, 0, z0 + (k + 0.5) * sz).applyMatrix4(frame.matrix);
        const { x, z } = this.corner;
        this.solid(x - halfX, x + halfX, frame.position.y + y0, frame.position.y + y1, z - halfZ, z + halfZ);
      }
    }
  }

  /** A turned group in the park at (x, z), for pieces built in their own frame. */
  frame(x: number, z: number, turn: number, y = 0): THREE.Group {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = turn;
    this.group.add(group);
    return group;
  }

  /** A flat textured face on a mesh, facing local +Z, with its own material. */
  face(texture: THREE.Texture, x: number, y: number, z: number, w: number, h: number, parent: THREE.Object3D, lit = true): THREE.Mesh {
    const material = lit
      ? new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7 })
      : new THREE.MeshBasicMaterial({ map: texture });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z);
    return this.add(mesh, parent, false);
  }

  /** A self-lit screen facing local +Z: drawn at its texture's own colours, untouched by tone mapping and fog. */
  screen(texture: THREE.Texture, x: number, y: number, z: number, w: number, h: number, parent: THREE.Object3D): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
    mesh.position.set(x, y, z);
    return this.add(mesh, parent, false);
  }
}
