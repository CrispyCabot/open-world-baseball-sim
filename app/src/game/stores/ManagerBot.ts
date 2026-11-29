import * as THREE from 'three';
import { Avatar } from '../Avatar.js';
import { torsoFront, torsoGeometry } from '../avatar/body.js';
import type { AvatarLook } from '../AvatarLook.js';
import { bake } from '../bake.js';
import type { BuildingFrame } from '../buildings/BuildingFrame.js';
import { toLocal, toWorld } from '../buildings/frame.js';
import { interiorPaint } from '../buildings/interiorMaterials.js';
import type { RouteNode } from './RouteNode.js';

const LOOK: AvatarLook = { skin: '#b98260', shirt: '#f2f1ec', pants: '#2b2f3a', shoes: '#1d1d20', hair: '#3a2a20' };
const WALK = 1.15;
const TURN = 7;
const ARRIVE = 0.05;
const STOP_CHANCE = 0.65;
/** The player this close and in the way stops the manager; held up this long, it turns back. */
const GIVE_WAY = 1;
const PATIENCE = 1.4;
const SAME_FLOOR = 1.5;

/** A box's size and centre below the hand, for the clipboard. */
type Box = [w: number, h: number, d: number, x: number, y: number, z: number];

const VEST_LAYER = 0.012;
/** Pieces worn on the vest's front: size, the point across and up they sit on, and how far out from it. */
type Front = [w: number, h: number, d: number, x: number, y: number, out: number];
const BADGE: Front[] = [[0.1, 0.014, 0.004, 0.11, 0.45, 0.002]];
const PLACKET: Front[] = [[0.085, 0.2, 0.004, 0, 0.46, 0.002]];
const TIE: Front[] = [
  [0.07, 0.05, 0.014, 0, 0.575, 0.008],
  [0.05, 0.38, 0.008, 0, 0.37, 0.007],
];
const BOARD: Box[] = [[0.02, 0.3, 0.23, 0, -0.13, 0.02]];
const PAPER: Box[] = [[0.004, 0.23, 0.19, -0.012, -0.15, 0.02]];
const CLIP: Box[] = [[0.03, 0.03, 0.08, -0.008, 0.005, 0.02]];

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const made = new THREE.Mesh(geometry, material);
  made.position.set(x, y, z);
  return made;
}

/** Turns a flat piece to lie on the vest's curved front at its point. */
function onVest([w, h, d, x, y, out]: Front, material: THREE.Material): THREE.Mesh {
  const z = torsoFront(x, y, VEST_LAYER) + out + d / 2;
  const piece = mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z);
  const step = 0.01;
  piece.rotation.set(Math.atan2(torsoFront(x, y + step, VEST_LAYER) - torsoFront(x, y - step, VEST_LAYER), 2 * step), Math.atan2(torsoFront(x - step, y, VEST_LAYER) - torsoFront(x + step, y, VEST_LAYER), 2 * step), 0);
  return piece;
}

function baked(meshes: THREE.Mesh[]): THREE.Group {
  const group = new THREE.Group();
  group.add(...meshes);
  bake(group);
  for (const made of meshes) made.geometry.dispose();
  return group;
}

/**
 * A hired store manager walking the shop: a white shirt and tie under a vest in the store's colour, a name badge and a
 * clipboard, built once from the game's avatar and moved from store to store. It strolls the route's lanes, stops at
 * shelves and the counter, and waits or turns back when the player stands in its way.
 */
export class ManagerBot {
  readonly root: THREE.Group;
  /** The store it is walking, or null while hidden. */
  storeId: string | null = null;
  private readonly avatar = new Avatar(LOOK);
  private readonly vest = new THREE.MeshStandardMaterial({ color: '#3d8a3d', roughness: 0.75 });
  private frame: BuildingFrame | null = null;
  private y = 0;
  private nodes: readonly RouteNode[] = [];
  private from = 0;
  private to = 0;
  private s = 0;
  private v = 0;
  private heading = 0;
  private wait = 0;
  private held = 0;

  constructor() {
    this.root = this.avatar.root;
    const shirt = new THREE.MeshStandardMaterial({ color: LOOK.shirt, roughness: 0.8 });
    const tie = interiorPaint('#8c1d2b', 0.6);
    this.avatar.wear(
      baked([
        mesh(torsoGeometry(VEST_LAYER, 0.05, 0.58), this.vest),
        ...BADGE.map((piece) => onVest(piece, shirt)),
        ...PLACKET.map((piece) => onVest(piece, shirt)),
        ...TIE.map((piece) => onVest(piece, tie)),
      ]),
    );
    const box = ([w, h, d, x, y, z]: Box, material: THREE.Material) => mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z);
    const clipboard = baked([
      ...BOARD.map((piece) => box(piece, interiorPaint('#8a5a3c', 0.7))),
      ...PAPER.map((piece) => box(piece, shirt)),
      ...CLIP.map((piece) => box(piece, interiorPaint('#9aa0a6', 0.4, 0.6))),
    ]);
    clipboard.rotation.x = -this.avatar.hand.rotation.x;
    this.avatar.hand.add(clipboard);
    this.root.traverse((child) => {
      child.castShadow = false;
    });
    this.root.visible = false;
  }

  /** Starts walking a store's route at its start, in the vest colour given; the same store again carries on. */
  show(storeId: string, frame: BuildingFrame, y: number, route: { nodes: RouteNode[]; start: number }, vest: string) {
    if (this.storeId === storeId) return;
    const start = route.nodes[route.start];
    if (!start) return;
    this.storeId = storeId;
    this.frame = frame;
    this.y = y;
    this.nodes = route.nodes;
    this.from = this.to = route.start;
    this.s = start.s;
    this.v = start.v;
    this.heading = start.look ? Math.atan2(start.look.s - start.s, start.look.v - start.v) : 0;
    this.wait = 0;
    this.held = 0;
    this.vest.color.set(vest);
    this.root.visible = true;
    this.place();
  }

  hide() {
    this.storeId = null;
    this.frame = null;
    this.root.visible = false;
  }

  update(dt: number, player: THREE.Vector3) {
    const frame = this.frame;
    const target = this.nodes[this.to];
    if (!frame || !target) return;
    let speed = 0;
    let face: number | null = null;
    if (this.wait > 0) {
      this.wait -= dt;
      const look = this.nodes[this.from]?.look;
      if (look) face = Math.atan2(look.s - this.s, look.v - this.v);
    } else {
      const ds = target.s - this.s;
      const dv = target.v - this.v;
      const distance = Math.hypot(ds, dv);
      const at = toLocal(frame, player.x, player.z);
      const ps = at.s - this.s;
      const pv = at.v - this.v;
      const gap = Math.hypot(ps, pv);
      const blocked = Math.abs(player.y - this.y) < SAME_FLOOR && gap < GIVE_WAY && ds * ps + dv * pv > 0.2 * distance * gap;
      if (distance < ARRIVE) this.arrive();
      else if (blocked) {
        face = Math.atan2(ps, pv);
        this.held += dt;
        if (this.held > PATIENCE) {
          [this.from, this.to] = [this.to, this.from];
          this.held = 0;
        }
      } else {
        this.held = 0;
        const step = Math.min(distance, WALK * dt);
        this.s += (ds / distance) * step;
        this.v += (dv / distance) * step;
        speed = dt > 0 ? step / dt : 0;
        face = Math.atan2(ds, dv);
      }
    }
    if (face !== null) {
      const delta = Math.atan2(Math.sin(face - this.heading), Math.cos(face - this.heading));
      this.heading += Math.sign(delta) * Math.min(Math.abs(delta), TURN * dt);
    }
    this.avatar.update(dt, speed, false, false);
    this.place();
  }

  /** At a spot: picks where to go next, not straight back unless it is a dead end, and sometimes stops to look first. */
  private arrive() {
    const node = this.nodes[this.to];
    const came = this.from;
    this.from = this.to;
    if (!node) return;
    const onward = node.links.filter((link) => link !== came);
    const choices = onward.length ? onward : node.links;
    this.to = choices[Math.floor(Math.random() * choices.length)] ?? this.from;
    this.wait = node.pause > 0 && Math.random() < STOP_CHANCE ? node.pause * (0.6 + Math.random() * 0.8) : 0;
  }

  private place() {
    const frame = this.frame;
    if (!frame) return;
    toWorld(frame, this.s, this.v, this.y, this.root.position);
    this.root.rotation.y = frame.heading + this.heading;
  }
}
