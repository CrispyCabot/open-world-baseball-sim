import * as THREE from 'three';
import {
  BLOCK_INDICES,
  BLOCK_SIZE,
  CITY_HALF,
  CURB_HEIGHT,
  BALLPARK_LOT,
  FIRST_BLOCK,
  LAST_BLOCK,
  PARK_BLOCK,
  PLAZA_BLOCK,
  ROAD_INDICES,
  ROAD_WIDTH,
  blockCenter,
  roadCenter,
  inBallparkBlocks,
  inBallparkLot,
  isCoreBlock,
} from './layout.js';
import type { Area } from './Area.js';
import { bake, collapse } from './bake.js';
import { Trees } from './city/trees.js';
import { dressBuilding } from './city/exterior.js';
import type { DressPlan } from './city/DressPlan.js';
import { facadeMaterials } from './city/facades.js';
import { hashString } from './buildings/hash.js';
import type { BakedRange } from './BakedRange.js';
import type { CityBuilding } from './CityBuilding.js';
import type { CityDesign } from './CityDesign.js';
import type { BuildingFrame } from './buildings/BuildingFrame.js';
import { toLocal, toWorld } from './buildings/frame.js';
import { between, createRandom, pick, type Random } from './random.js';
import { FACADE_BAYS, asphaltTexture, crateTexture, grassTexture, pavementTexture } from './textures.js';
import { setVehicleDarkness } from './vehicles/model.js';
import { dressGarage } from './garages/build.js';
import type { Garage } from './garages/Garage.js';
import { Garages } from './garages/Garages.js';
import { RAMP, RAMP_LANE } from './garages/layout.js';
import { setGarageDarkness } from './garages/sign.js';

const AWNING_COLORS = ['#b8453c', '#2f6f73', '#d9a441', '#3f5f8f', '#5c7f45'];
export const BAY_WIDTH = 3.2;
export const FLOOR_HEIGHT = 3.4;
const BOUNDARY_TREE_SPACING = 8;
const CLASSIC_STREET = { lampsBetween: false, trees: 0.6 };

export function blockTag(i: number, j: number): string {
  return `block:${i},${j}`;
}

function buildingTag(id: string): string {
  return `building:${id}`;
}

function entranceTag(id: string): string {
  return `entrance:${id}`;
}

function inside(area: Area, x: number, z: number): boolean {
  return x > area.x0 && x < area.x1 && z > area.z0 && z < area.z1;
}

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** Instanced things that can be taken out of view one at a time by index. */
type Hideable = { hide(index: number): void; commit(): void };

function instances(meshes: THREE.InstancedMesh[]): Hideable {
  return {
    hide: (index) => {
      for (const mesh of meshes) mesh.setMatrixAt(index, HIDDEN);
    },
    commit: () => {
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function standard(color: string, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
}

function flat(geometry: THREE.PlaneGeometry): THREE.PlaneGeometry {
  return geometry.rotateX(-Math.PI / 2);
}

function scaleFacadeUvs(geometry: THREE.BoxGeometry, w: number, h: number, d: number, random: Random) {
  const uv = geometry.getAttribute('uv');
  const span = BAY_WIDTH * FACADE_BAYS;
  const rise = FLOOR_HEIGHT * FACADE_BAYS;
  const faces: [number, number][] = [
    [d / span, h / rise],
    [d / span, h / rise],
    [w / span, d / span],
    [w / span, d / span],
    [w / span, h / rise],
    [w / span, h / rise],
  ];
  faces.forEach(([su, sv], face) => {
    const offsetU = Math.floor(random() * FACADE_BAYS) / FACADE_BAYS;
    for (let v = 0; v < 4; v++) {
      const index = face * 4 + v;
      uv.setXY(index, uv.getX(index) * su + offsetU, uv.getY(index) * sv);
    }
  });
  uv.needsUpdate = true;
}

export class City {
  readonly group = new THREE.Group();
  readonly colliders: THREE.Box3[] = [];
  /** Every building in build order; ids stay the same on every load. */
  readonly buildings: CityBuilding[] = [];
  /** The parking garages; their colliders are kept apart from the buildings', which the maps draw as solid blocks. */
  readonly garages: Garages;
  readonly spawn = new THREE.Vector3(blockCenter(PARK_BLOCK.i), CURB_HEIGHT, blockCenter(PARK_BLOCK.j) + 15);

  private random: Random;
  private readonly facades = facadeMaterials();
  /** Vertex-coloured trim, awnings, balconies and roof clutter on the outside of buildings. */
  readonly decorMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  private readonly pavementMaterial = new THREE.MeshStandardMaterial({ map: pavementTexture(), roughness: 0.9 });
  readonly roofMaterial = standard('#6c6e70');
  private readonly concreteMaterial = standard('#9d9a93');
  readonly darkMaterial = standard('#2d3034', { roughness: 0.5 });
  readonly lampMaterial = standard('#fff3d0', { emissive: '#ffd98a', emissiveIntensity: 0.15 });
  private readonly woodMaterial = standard('#8a5a35');
  private readonly crateMaterial = new THREE.MeshStandardMaterial({ map: crateTexture(), roughness: 0.9 });
  private readonly trees: THREE.Vector3[] = [];
  private readonly lamps: THREE.Vector3[] = [];
  private readonly treeBoxes: THREE.Box3[] = [];
  private readonly lampBoxes: THREE.Box3[] = [];
  private readonly street: { trees: Hideable | null; lamps: Hideable | null } = { trees: null, lamps: null };
  /** Which block each tree and lamp, and the meshes and colliders built while it was set, belong to. */
  private tag: string | null = null;
  private readonly treeTags: (string | null)[] = [];
  private readonly lampTags: (string | null)[] = [];
  private readonly taggedColliders = new Map<string, THREE.Box3[]>();
  private readonly instanced: { items: Hideable; tags: (string | null)[] }[] = [];
  private readonly paint: { mesh: THREE.InstancedMesh; spots: THREE.Vector3[] }[] = [];
  private baked = new Map<string, BakedRange[]>();
  /** The baked vertices of each opened building as they were, so a sold home can stand again. */
  private readonly opened = new Map<string, Float32Array[]>();
  private readonly cleared = new Set<string>();
  private readonly awned = new Set<string>();

  constructor(readonly design: CityDesign) {
    this.garages = new Garages(design.garages);
    this.random = createRandom(design.coreSeed);
    this.pavementMaterial.map?.repeat.set(BLOCK_SIZE / 2, BLOCK_SIZE / 2);
    this.buildGround();
    this.buildRoadMarkings();
    this.buildBlocks(true);
    this.buildBallparkLot();
    // The core blocks draw from their own seed in their original order, so their buildings stay as they were.
    this.random = createRandom(design.outerSeed);
    this.buildBlocks(false);
    this.buildBoundary();
    this.buildTrees();
    this.buildLamps();
    for (const garage of this.garages.list) {
      const entrance = toWorld(garage.frame, RAMP_LANE, 0);
      this.clearDoorway({ ...garage.frame, x: entrance.x, z: entrance.z }, RAMP.s1 - RAMP.s0);
    }
    this.baked = bake(this.group);
  }

  /**
   * Takes the given blocks out of the city (buildings, trees, lamps, benches and their colliders) and the road
   * paint inside the area, for the ballpark to build over. Returns the colliders that went.
   */
  clearArea(area: Area, blocks: readonly string[]): THREE.Box3[] {
    const gone = new Set(blocks);
    for (const tag of blocks) {
      this.cleared.add(tag);
      collapse(this.baked.get(tag) ?? []);
    }
    for (const { items, tags } of this.instanced) {
      tags.forEach((tag, index) => {
        if (tag && gone.has(tag)) items.hide(index);
      });
      items.commit();
    }
    for (const { mesh, spots } of this.paint) {
      spots.forEach((spot, index) => {
        if (inside(area, spot.x, spot.z)) mesh.setMatrixAt(index, HIDDEN);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const building of this.buildings) {
      if (gone.has(blockTag(building.block.i, building.block.j))) collapse(this.ownRanges(building.id));
    }
    const removed = blocks.flatMap((tag) => this.taggedColliders.get(tag) ?? []);
    for (const tag of blocks) this.taggedColliders.delete(tag);
    const removedSet = new Set(removed);
    const kept = this.colliders.filter((box) => !removedSet.has(box));
    this.colliders.length = 0;
    this.colliders.push(...kept);
    return removed;
  }

  /** Takes the street lamps and trees out of the way of a drive-in door; returns their colliders. */
  clearDoorway(frame: BuildingFrame, width: number, reach = 7): THREE.Box3[] {
    const removed: THREE.Box3[] = [];
    const clear = (spots: THREE.Vector3[], boxes: THREE.Box3[], items: Hideable | null) => {
      spots.forEach((spot, index) => {
        const { s, v } = toLocal(frame, spot.x, spot.z);
        if (Math.abs(s) > width / 2 + 1 || v > 0.5 || v < -reach) return;
        items?.hide(index);
        if (boxes[index]) removed.push(boxes[index]);
      });
      items?.commit();
    };
    clear(this.lamps, this.lampBoxes, this.street.lamps);
    clear(this.trees, this.treeBoxes, this.street.trees);
    const gone = new Set(removed);
    const kept = this.colliders.filter((box) => !gone.has(box));
    this.colliders.length = 0;
    this.colliders.push(...kept);
    for (const [tag, boxes] of this.taggedColliders) this.taggedColliders.set(tag, boxes.filter((box) => !gone.has(box)));
    return removed;
  }

  /** Hides a building's own box and door so an enterable shell can stand in its place; returns its solid collider. */
  openBuilding(id: string): THREE.Box3 | null {
    const building = this.buildings.find((candidate) => candidate.id === id);
    if (!building) return null;
    const ranges = this.ownRanges(id);
    if (!this.opened.has(id)) this.opened.set(id, ranges.map(({ mesh, start, count }) => (mesh.geometry.getAttribute('position').array as Float32Array).slice(start * 3, (start + count) * 3)));
    collapse(ranges);
    return building.collider;
  }

  /** The baked parts that go when a building opens: its box, its door and the dressing around its entrance. */
  private ownRanges(id: string): BakedRange[] {
    return [...(this.baked.get(buildingTag(id)) ?? []), ...(this.baked.get(entranceTag(id)) ?? [])];
  }

  /** Takes away the dressing around a solid building's door, for a landmark that puts its own front there. */
  clearEntrance(id: string) {
    collapse(this.baked.get(entranceTag(id)) ?? []);
  }

  /** Puts an opened building's own box and door back, unless its block has gone; returns its solid collider. */
  closeBuilding(id: string): THREE.Box3 | null {
    const building = this.buildings.find((candidate) => candidate.id === id);
    const saved = this.opened.get(id);
    if (!building || !saved || this.cleared.has(blockTag(building.block.i, building.block.j))) return null;
    this.ownRanges(id).forEach(({ mesh, start }, index) => {
      const position = mesh.geometry.getAttribute('position');
      const original = saved[index];
      if (!(position instanceof THREE.BufferAttribute) || !original) return;
      (position.array as Float32Array).set(original, start * 3);
      position.needsUpdate = true;
    });
    this.opened.delete(id);
    return building.collider;
  }

  /** Fades the windows, street lamps and vehicle lights from day (0) to full night (1). */
  setDarkness(darkness: number) {
    for (const { material } of this.facades) material.emissiveIntensity = 0.9 * darkness;
    this.lampMaterial.emissiveIntensity = 0.15 + 2.85 * darkness;
    setGarageDarkness(darkness);
    setVehicleDarkness(darkness);
  }

  private add<T extends THREE.Object3D>(object: T, shadows = true): T {
    object.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = shadows;
        child.receiveShadow = true;
        if (this.tag) child.userData.tag = this.tag;
      }
    });
    this.group.add(object);
    return object;
  }

  private solid(cx: number, cz: number, w: number, d: number, bottom: number, top: number): THREE.Box3 {
    const box = new THREE.Box3(new THREE.Vector3(cx - w / 2, bottom, cz - d / 2), new THREE.Vector3(cx + w / 2, top, cz + d / 2));
    this.colliders.push(box);
    if (this.tag) this.taggedColliders.set(this.tag, [...(this.taggedColliders.get(this.tag) ?? []), box]);
    return box;
  }

  private box(material: THREE.Material, cx: number, cz: number, w: number, d: number, bottom: number, top: number, collide = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, top - bottom, d), material);
    mesh.position.set(cx, (bottom + top) / 2, cz);
    this.add(mesh);
    if (collide) this.solid(cx, cz, w, d, bottom, top);
    return mesh;
  }

  private buildGround() {
    const size = CITY_HALF * 2;
    const asphalt = asphaltTexture();
    asphalt.repeat.set(size / 8, size / 8);
    const road = new THREE.Mesh(flat(new THREE.PlaneGeometry(size, size)), new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.95 }));
    this.add(road, false);

    const grass = grassTexture();
    grass.repeat.set(300, 300);
    const field = new THREE.Mesh(flat(new THREE.PlaneGeometry(2400, 2400)), new THREE.MeshStandardMaterial({ map: grass, roughness: 1 }));
    field.position.y = -0.03;
    this.add(field, false);
  }

  /** The merged blocks under the ballpark: a sidewalk round the edge and grass inside. */
  private buildBallparkLot() {
    const { x0, x1, z0, z1 } = BALLPARK_LOT;
    const width = x1 - x0;
    const depth = z1 - z0;
    const pavement = this.pavementMaterial.clone();
    const tiles = this.pavementMaterial.map?.clone() ?? null;
    if (tiles) {
      tiles.repeat.set(width / 2, depth / 2);
      tiles.needsUpdate = true;
    }
    pavement.map = tiles;
    this.box(pavement, (x0 + x1) / 2, (z0 + z1) / 2, width, depth, 0, CURB_HEIGHT);
    const grass = grassTexture();
    grass.repeat.set(width / 8, depth / 8);
    const lawn = new THREE.Mesh(flat(new THREE.PlaneGeometry(width - 5, depth - 5)), new THREE.MeshStandardMaterial({ map: grass, roughness: 1 }));
    lawn.position.set((x0 + x1) / 2, CURB_HEIGHT + 0.004, (z0 + z1) / 2);
    this.add(lawn, false);
  }

  private buildRoadMarkings() {
    const lines: THREE.Matrix4[] = [];
    const stripes: THREE.Matrix4[] = [];
    const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2);

    for (const k of ROAD_INDICES) {
      const road = roadCenter(k);
      for (const i of BLOCK_INDICES) {
        const start = blockCenter(i) - BLOCK_SIZE / 2 + 5;
        for (let along = start; along < start + BLOCK_SIZE - 9; along += 4.5) {
          lines.push(new THREE.Matrix4().makeTranslation(road, 0.012, along + 1));
          lines.push(new THREE.Matrix4().makeTranslation(along + 1, 0.012, road).multiply(turn));
        }
      }
    }

    for (const k of ROAD_INDICES) {
      for (const l of ROAD_INDICES) {
        const x = roadCenter(k);
        const z = roadCenter(l);
        const offset = ROAD_WIDTH / 2 + 1.8;
        for (let across = -ROAD_WIDTH / 2 + 1.2; across <= ROAD_WIDTH / 2 - 1.2; across += 1.25) {
          if (k <= LAST_BLOCK) stripes.push(new THREE.Matrix4().makeTranslation(x + offset, 0.012, z + across).multiply(turn));
          if (k > FIRST_BLOCK) stripes.push(new THREE.Matrix4().makeTranslation(x - offset, 0.012, z + across).multiply(turn));
          if (l <= LAST_BLOCK) stripes.push(new THREE.Matrix4().makeTranslation(x + across, 0.012, z + offset));
          if (l > FIRST_BLOCK) stripes.push(new THREE.Matrix4().makeTranslation(x + across, 0.012, z - offset));
        }
      }
    }

    const paint = standard('#ece7d6', { roughness: 0.7 });
    const instanced = (geometry: THREE.PlaneGeometry, matrices: THREE.Matrix4[]) => {
      const open = matrices.filter((matrix) => !inBallparkLot(matrix.elements[12], matrix.elements[14]));
      const mesh = new THREE.InstancedMesh(flat(geometry), paint, open.length);
      open.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.paint.push({ mesh, spots: open.map((matrix) => new THREE.Vector3().setFromMatrixPosition(matrix)) });
    };
    instanced(new THREE.PlaneGeometry(0.18, 2.2), lines);
    instanced(new THREE.PlaneGeometry(0.6, 3), stripes);
  }

  private buildBlocks(core: boolean) {
    for (const i of BLOCK_INDICES) {
      for (const j of BLOCK_INDICES) {
        if (isCoreBlock(i, j) !== core || inBallparkBlocks(i, j)) continue;
        this.tag = blockTag(i, j);
        this.buildBlock(i, j);
        this.tag = null;
      }
    }
  }

  private buildBlock(i: number, j: number) {
    const cx = blockCenter(i);
    const cz = blockCenter(j);
    this.box(this.pavementMaterial, cx, cz, BLOCK_SIZE, BLOCK_SIZE, 0, CURB_HEIGHT);

    const isPark = i === PARK_BLOCK.i && j === PARK_BLOCK.j;
    if (isPark) this.buildPark(cx, cz);
    else if (i === PLAZA_BLOCK.i && j === PLAZA_BLOCK.j) this.buildPlaza(cx, cz);
    else {
      const ring = Math.max(Math.abs(i - PARK_BLOCK.i), Math.abs(j - PARK_BLOCK.j));
      const big = this.design.bigLots.find((lot) => lot.i === i && lot.j === j);
      const garage = this.garages.list.find(({ site }) => site.i === i && site.j === j);
      if (garage) {
        this.discard(() => this.buildBuildings(i, j, ring));
        this.buildGarage(garage);
      } else if (big) this.buildBigLots(i, j, ring, big.widths, big.depths);
      else this.buildBuildings(i, j, ring);
    }

    const edge = BLOCK_SIZE / 2 - 1.2;
    const street = this.design.seed === null || isPark ? CLASSIC_STREET : { lampsBetween: this.random() < 0.4, trees: between(this.random, 0.35, 0.85) };
    for (const t of [-16, -8, 0, 8, 16]) {
      const spots = [
        new THREE.Vector3(cx + t, CURB_HEIGHT, cz - edge),
        new THREE.Vector3(cx + t, CURB_HEIGHT, cz + edge),
        new THREE.Vector3(cx - edge, CURB_HEIGHT, cz + t),
        new THREE.Vector3(cx + edge, CURB_HEIGHT, cz + t),
      ];
      for (const spot of spots) {
        if ((Math.abs(t) === 8) !== street.lampsBetween) {
          if (isPark || this.random() < street.trees) this.addTree(spot);
        } else {
          this.lamps.push(spot);
          this.lampTags.push(this.tag);
          this.lampBoxes.push(this.solid(spot.x, spot.z, 0.3, 0.3, CURB_HEIGHT, CURB_HEIGHT + 5.3));
        }
      }
    }
  }

  private buildBuildings(i: number, j: number, ring: number) {
    const cx = blockCenter(i);
    const cz = blockCenter(j);
    const inner = BLOCK_SIZE - 6;
    const widths = this.split(inner, this.random() < 0.5 ? 2 : 3);
    const depths = this.split(inner, 2);
    let x0 = cx - inner / 2;
    widths.forEach((lotWidth, xi) => {
      let z0 = cz - inner / 2;
      depths.forEach((lotDepth, zi) => {
        const x = x0 + lotWidth / 2;
        const z = z0 + lotDepth / 2;
        z0 += lotDepth;
        if (this.random() < 0.08) {
          this.addTree(new THREE.Vector3(x, CURB_HEIGHT, z));
          this.addBench(x + 2.2, z, Math.PI / 2);
          return;
        }
        const streetSides = {
          west: xi === 0,
          east: xi === widths.length - 1,
          north: zi === 0,
          south: zi === depths.length - 1,
        };
        this.addBuilding(i, j, x, z, lotWidth - 1.6, lotDepth - 1.6, ring, streetSides);
      });
      x0 += lotWidth;
    });
  }

  /**
   * Builds the block as a few even lots. The usual buildings are built and taken down first, so the shared random
   * stream, and every block built after this one, stays as it was.
   */
  private buildBigLots(i: number, j: number, ring: number, across: number, deep: number) {
    this.discard(() => this.buildBuildings(i, j, ring));
    const shared = this.random;
    this.random = createRandom(this.design.bigLotSeed + i * 97 + j);
    const inner = BLOCK_SIZE - 6;
    const width = inner / across;
    const depth = inner / deep;
    for (let xi = 0; xi < across; xi++) {
      for (let zi = 0; zi < deep; zi++) {
        const x = blockCenter(i) - inner / 2 + width * (xi + 0.5);
        const z = blockCenter(j) - inner / 2 + depth * (zi + 0.5);
        const sides = { west: xi === 0, east: xi === across - 1, north: zi === 0, south: zi === deep - 1 };
        this.addBuilding(i, j, x, z, width - 1.6, depth - 1.6, ring, sides);
      }
    }
    this.random = shared;
  }

  /** Runs build and takes away everything it added, keeping only what it drew from the shared random stream. */
  private discard(build: () => void) {
    const children = this.group.children.length;
    const colliders = this.colliders.length;
    const tagged = this.tag ? [...(this.taggedColliders.get(this.tag) ?? [])] : [];
    const buildings = this.buildings.length;
    const trees = this.trees.length;
    build();
    for (const child of this.group.children.slice(children)) {
      this.group.remove(child);
      child.traverse((part) => {
        if (part instanceof THREE.Mesh) part.geometry.dispose();
      });
    }
    this.colliders.length = colliders;
    if (this.tag) this.taggedColliders.set(this.tag, tagged);
    this.buildings.length = buildings;
    this.trees.length = trees;
    this.treeTags.length = trees;
    this.treeBoxes.length = trees;
  }

  private buildGarage(garage: Garage) {
    const { decor, signs } = dressGarage(garage);
    for (const mesh of decor.meshes(this.decorMaterial, this.lampMaterial)) this.add(mesh, mesh.castShadow);
    this.add(signs, false);
  }

  private split(length: number, parts: number): number[] {
    const weights = Array.from({ length: parts }, () => between(this.random, 0.7, 1.3));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    return weights.map((weight) => (weight / total) * length);
  }

  /** Whether the city hung an awning over this building's door face, so a store does not hang a second. */
  hasAwning(id: string): boolean {
    return this.awned.has(id);
  }

  /** A facade suited to the building's height, drawn from its own seed so the shared stream is left as it was. */
  private facadeFor(height: number, look: Random) {
    const band = height < 12 ? 0 : height > 30 ? 2 : 1;
    const total = this.facades.reduce((sum, { style }) => sum + style.weights[band] / style.palettes.length, 0);
    let roll = look() * total;
    for (const facade of this.facades) if ((roll -= facade.style.weights[band] / facade.style.palettes.length) <= 0) return facade;
    return this.facades[0]!;
  }

  private addBuilding(
    i: number,
    j: number,
    x: number,
    z: number,
    w: number,
    d: number,
    ring: number,
    sides: Record<'west' | 'east' | 'north' | 'south', boolean>,
  ) {
    const low = this.random() < 0.2;
    const height = low ? between(this.random, 6, 10) : ring === 1 ? between(this.random, 22, 58) : between(this.random, 9, 26);
    pick(this.random, this.facades);
    const id = `${i},${j}:${this.buildings.filter((building) => building.block.i === i && building.block.j === j).length}`;
    const look = createRandom(hashString(`${this.design.buildingSalt}:${id}:look`));
    const facade = this.facadeFor(height, look);
    const wall = facade.material;
    const materials = [wall, wall, this.roofMaterial, this.roofMaterial, wall, wall];

    const geometry = new THREE.BoxGeometry(w, height, d);
    scaleFacadeUvs(geometry, w, height, d, this.random);
    const mesh = new THREE.Mesh(geometry, materials);
    mesh.position.set(x, CURB_HEIGHT + height / 2, z);
    this.add(mesh);
    const collider = this.solid(x, z, w, d, CURB_HEIGHT, CURB_HEIGHT + height);
    mesh.userData.tag = buildingTag(id);
    let roof = CURB_HEIGHT + height;
    let setback: DressPlan['tier'] = null;

    if (height > 30 && w > 9 && d > 9) {
      const tierW = w * 0.62;
      const tierD = d * 0.62;
      const tierH = between(this.random, 4, 10);
      const tier = new THREE.BoxGeometry(tierW, tierH, tierD);
      scaleFacadeUvs(tier, tierW, tierH, tierD, this.random);
      const top = new THREE.Mesh(tier, materials);
      top.position.set(x, roof + tierH / 2, z);
      this.add(top);
      roof += tierH;
      setback = { w: tierW, d: tierD };
      if (this.random() < 0.6) {
        const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6), this.darkMaterial);
        antenna.position.set(x, roof + 3, z);
        this.add(antenna);
      }
    }

    for (let n = Math.floor(between(this.random, 1, 3)); n > 0; n--) {
      const unitX = x + between(this.random, -w / 3, w / 3);
      const unitZ = z + between(this.random, -d / 3, d / 3);
      this.box(this.concreteMaterial, unitX, unitZ, 1.6, 1.2, roof, roof + 1, false);
    }

    const facing: [keyof typeof sides, number, number, number][] = [
      ['north', x, z - d / 2, 0],
      ['south', x, z + d / 2, Math.PI],
      ['west', x - w / 2, z, Math.PI / 2],
      ['east', x + w / 2, z, -Math.PI / 2],
    ];
    let door: THREE.Mesh | null = null;
    const streets: DressPlan['streets'] = [];
    for (const [side, fx, fz, angle] of facing) {
      if (!sides[side]) continue;
      const front = new THREE.Group();
      front.position.set(fx, CURB_HEIGHT, fz);
      front.rotation.y = angle;
      if (!door) {
        door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.5, 0.1), this.darkMaterial);
        door.position.set(0, 1.25, -0.04);
        front.add(door);
        this.buildings.push({ id, block: { i, j }, x, z, w, d, height, door: { side, x: fx, z: fz }, facade: wall, collider });
      }
      streets.push({ side, awning: this.random() < 0.4 ? pick(this.random, AWNING_COLORS) : null });
      this.add(front);
    }
    if (door) door.userData.tag = buildingTag(id);
    const dressed = dressBuilding(
      { x, z, w, d, base: CURB_HEIGHT, height, tier: setback, streets, door: streets[0]?.side ?? null, style: facade.style, palette: facade.palette },
      look,
    );
    const decor = this.decorMaterial;
    for (const mesh of dressed.standing.meshes(decor, this.lampMaterial)) this.add(mesh, mesh.castShadow);
    for (const mesh of dressed.entrance.meshes(decor, this.lampMaterial)) this.add(mesh, mesh.castShadow).userData.tag = entranceTag(id);
    if (streets[0]?.awning) this.awned.add(id);
  }

  private buildPark(cx: number, cz: number) {
    const grass = grassTexture();
    grass.repeat.set(12, 12);
    const lawn = new THREE.Mesh(flat(new THREE.PlaneGeometry(BLOCK_SIZE - 4, BLOCK_SIZE - 4)), new THREE.MeshStandardMaterial({ map: grass, roughness: 1 }));
    lawn.position.set(cx, CURB_HEIGHT + 0.005, cz);
    this.add(lawn, false);

    const gravel = standard('#cbbd9f', { roughness: 1 });
    for (const rotation of [0, Math.PI / 2]) {
      const path = new THREE.Mesh(flat(new THREE.PlaneGeometry(3, BLOCK_SIZE - 4)), gravel);
      path.rotation.y = rotation;
      path.position.set(cx, CURB_HEIGHT + 0.012, cz);
      this.add(path, false);
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(6, 8.5, 48).rotateX(-Math.PI / 2), gravel);
    ring.position.set(cx, CURB_HEIGHT + 0.018, cz);
    this.add(ring, false);

    this.buildFountain(cx, cz);

    for (let placed = 0, tries = 0; placed < 18 && tries < 400; tries++) {
      const x = between(this.random, -16, 16);
      const z = between(this.random, -16, 16);
      if (Math.abs(x) < 2.8 || Math.abs(z) < 2.8 || Math.hypot(x, z) < 10) continue;
      if (this.trees.some((tree) => Math.hypot(tree.x - cx - x, tree.z - cz - z) < 4)) continue;
      this.addTree(new THREE.Vector3(cx + x, CURB_HEIGHT, cz + z));
      placed++;
    }

    for (const distance of [12, -12]) {
      this.addBench(cx + 2.4, cz + distance, -Math.PI / 2);
      this.addBench(cx - 2.4, cz + distance, Math.PI / 2);
      this.addBench(cx + distance, cz + 2.4, Math.PI);
      this.addBench(cx + distance, cz - 2.4, 0);
    }
    for (const angle of [0.25, 0.75, 1.25, 1.75]) {
      const spot = new THREE.Vector3(cx + Math.cos(angle * Math.PI) * 9.4, CURB_HEIGHT, cz + Math.sin(angle * Math.PI) * 9.4);
      this.lamps.push(spot);
      this.lampTags.push(this.tag);
      this.lampBoxes.push(this.solid(spot.x, spot.z, 0.3, 0.3, CURB_HEIGHT, CURB_HEIGHT + 5.3));
    }
  }

  private buildFountain(cx: number, cz: number) {
    const stone = standard('#bdb6a8');
    const base = CURB_HEIGHT;
    const parts: [THREE.CylinderGeometry, THREE.Material, number][] = [
      [new THREE.CylinderGeometry(4.2, 4.4, 0.7, 40), stone, base + 0.35],
      [new THREE.CylinderGeometry(0.35, 0.45, 2.1, 16), stone, base + 1.05],
      [new THREE.CylinderGeometry(1.3, 0.6, 0.3, 24), stone, base + 2.15],
    ];
    for (const [geometry, material, y] of parts) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(cx, y, cz);
      this.add(mesh);
    }
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(3.9, 3.9, 0.06, 40),
      new THREE.MeshStandardMaterial({ color: '#4f93b8', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85 }),
    );
    water.position.set(cx, base + 0.62, cz);
    this.add(water, false);

    this.solid(cx, cz, 7.6, 4.6, base, base + 0.7);
    this.solid(cx, cz, 4.6, 7.6, base, base + 0.7);
    this.solid(cx, cz, 0.8, 0.8, base, base + 2.0);
    this.solid(cx, cz, 2.4, 2.4, base + 2.0, base + 2.3);
  }

  private buildPlaza(cx: number, cz: number) {
    const top = CURB_HEIGHT;
    const steps: [number, number, number][] = [
      [-13, 2, 0.8],
      [-11, 2, 1.5],
      [-9, 2, 2.2],
      [-7, 2, 2.9],
      [-4.25, 3.5, 3.6],
      [12.25, 3.5, 3.6],
    ];
    for (const [x, size, height] of steps) this.box(this.crateMaterial, cx + x, cz - 8, size, size, top, top + height);

    const planks: [number, number, number][] = [
      [-2.5, 3, 2.7],
      [4.6, 10.5, 4.9],
    ];
    for (const [from, to, post] of planks) {
      this.box(this.woodMaterial, cx + (from + to) / 2, cz - 8, to - from, 1, top + 3.35, top + 3.6);
      this.box(this.darkMaterial, cx + post, cz - 8, 0.2, 0.2, top, top + 3.35);
    }

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3), this.darkMaterial);
    pole.position.set(cx + 12.25, top + 5.1, cz - 8);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.04), standard('#6fb39d'));
    flag.position.set(cx + 12.85, top + 6.2, cz - 8);
    this.add(pole);
    this.add(flag);

    const tunnelZ = cz + 9;
    for (const side of [-1.2, 1.2]) this.box(this.concreteMaterial, cx, tunnelZ + side, 8, 0.5, top, top + 1.3);
    this.box(this.concreteMaterial, cx, tunnelZ, 8, 2.9, top + 1.3, top + 1.6);

    const leaves = standard('#4f8a4a', { flatShading: true });
    for (const x of [-12, -6, 6, 12]) {
      this.box(this.concreteMaterial, cx + x, cz + 2, 3, 1.2, top, top + 0.8);
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.5, 0.9), leaves);
      hedge.position.set(cx + x, top + 1.05, cz + 2);
      this.add(hedge);
    }
  }

  private addTree(position: THREE.Vector3) {
    this.trees.push(position.clone());
    this.treeTags.push(this.tag);
    this.treeBoxes.push(this.solid(position.x, position.z, 0.5, 0.5, position.y, position.y + 2.6));
  }

  private addBench(x: number, z: number, rotation: number) {
    const bench = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.5), this.woodMaterial);
    seat.position.y = 0.45;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.4, 0.06), this.woodMaterial);
    back.position.set(0, 0.78, -0.24);
    bench.add(seat, back);
    for (const side of [-0.75, 0.75]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.45), this.darkMaterial);
      leg.position.set(side, 0.22, 0);
      bench.add(leg);
    }
    bench.position.set(x, CURB_HEIGHT, z);
    bench.rotation.y = rotation;
    this.add(bench);
    const sideways = Math.abs(Math.sin(rotation)) > 0.5;
    this.solid(x, z, sideways ? 0.55 : 1.8, sideways ? 1.8 : 0.55, CURB_HEIGHT, CURB_HEIGHT + 0.5);
  }

  private buildBoundary() {
    const edge = CITY_HALF + 0.4;
    const length = CITY_HALF * 2 + 1.6;
    const walls: [number, number, number, number][] = [
      [0, -edge, length, 0.8],
      [0, edge, length, 0.8],
      [-edge, 0, 0.8, length],
      [edge, 0, 0.8, length],
    ];
    for (const [x, z, w, d] of walls) {
      this.box(this.concreteMaterial, x, z, w, d, 0, 1.2, false);
      this.solid(x, z, w, d, 0, 80);
    }
    const trees = Math.round(((CITY_HALF * 2 + 40) * 4) / BOUNDARY_TREE_SPACING);
    for (let n = 0; n < trees; n++) {
      const along = between(this.random, -CITY_HALF - 20, CITY_HALF + 20);
      const out = CITY_HALF + between(this.random, 5, 30);
      const side = n % 4;
      const x = side < 2 ? along : side === 2 ? -out : out;
      const z = side < 2 ? (side === 0 ? -out : out) : along;
      this.trees.push(new THREE.Vector3(x, 0, z));
      this.treeTags.push(null);
    }
  }

  private buildTrees() {
    const park = blockTag(PARK_BLOCK.i, PARK_BLOCK.j);
    const trees = new Trees(
      this.trees,
      this.treeTags.map((tag) => (tag === null ? 'forest' : tag === park ? 'park' : 'street')),
      hashString(`${this.design.buildingSalt}:trees`),
    );
    for (const mesh of trees.meshes) this.add(mesh);
    this.instanced.push({ items: trees, tags: this.treeTags });
    this.street.trees = trees;
  }

  private buildLamps() {
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 5, 8), this.darkMaterial, this.lamps.length);
    const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 0.35, 0.45), this.lampMaterial, this.lamps.length);
    const matrix = new THREE.Matrix4();
    this.lamps.forEach((spot, index) => {
      pole.setMatrixAt(index, matrix.makeTranslation(spot.x, spot.y + 2.5, spot.z));
      head.setMatrixAt(index, matrix.makeTranslation(spot.x, spot.y + 5.15, spot.z));
    });
    this.add(pole);
    this.add(head, false);
    const lamps = instances([pole, head]);
    this.instanced.push({ items: lamps, tags: this.lampTags });
    this.street.lamps = lamps;
  }
}
