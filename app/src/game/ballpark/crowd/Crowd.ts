import { SELLING_GAMES, gameAttendance, type GameKind } from '@owbs/shared';
import * as THREE from 'three';
import { createRandom, pick } from '../../random.js';
import { HOME } from '../field.js';
import type { PracticeGameHud } from '../../practiceGame/PracticeGameHud.js';
import type { StadiumPalette } from '../management/StadiumPalette.js';
import type { StadiumPiece } from '../management/StadiumPiece.js';
import { crowdNoise } from './CrowdNoise.js';
import type { CrowdSpot } from './CrowdSpot.js';
import { railSpots, seatSpots } from './crowdSpots.js';
import { fanMaterial } from './fanMaterial.js';
import { seatedFan, standingFan } from './fanGeometry.js';

/** The most fans drawn at once, enough to fill every seat in the Space Leagues park at about 345k triangles in one draw call. */
export const MAX_FANS = 7500;
const MAX_STANDING = 160;
const CHEER_FADE = 2.4;
const SHIRTS = ['#f4f4f2', '#2b2f36', '#8d949c', '#c8102e', '#1f4fa0', '#2f8a3a', '#e8b923', '#7fb2e0', '#6b3fa0', '#e07b39'];
const SKINS = ['#f1c9a5', '#e0ac85', '#c68863', '#8d5a3b', '#5c3a24'];

/** Instanced fans for the stands, plus the vendors behind the concession counters: two draw calls, no shadows. */
export class Crowd {
  readonly group = new THREE.Group();
  private readonly look = fanMaterial();
  private readonly seated = this.instanced(seatedFan(), MAX_FANS);
  private readonly standing = this.instanced(standingFan(), MAX_STANDING);
  private seats: CrowdSpot[] = [];
  private rail: CrowdSpot[] = [];
  private vendors: CrowdSpot[] = [];
  private readonly games = new Map<string, GameKind>();
  /** The home team's momentum, which sets how full the stands get. */
  momentum = 0;
  private shown = -1;
  private uniform = '#c8102e';
  private fanShirts: string[] = [];
  private lastScore = '';
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly place = new THREE.Vector3();
  private readonly size = new THREE.Vector3(1, 1, 1);
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor() {
    this.group.position.copy(HOME);
    this.group.add(this.seated, this.standing);
  }

  private instanced(geometry: THREE.BufferGeometry, capacity: number): THREE.InstancedMesh {
    const random = createRandom(capacity);
    const colour = new THREE.Color();
    const shirt = new Float32Array(capacity * 3);
    const skin = new Float32Array(capacity * 3);
    const mood = new Float32Array(capacity * 3);
    for (let n = 0; n < capacity; n++) {
      colour.set(pick(random, SKINS)).toArray(skin, n * 3);
      mood[n * 3] = random() * Math.PI * 2;
      mood[n * 3 + 1] = 0.4 + random() * 0.6;
      mood[n * 3 + 2] = random() < 0.75 ? random() * 0.25 : 0.6 + random() * 0.4;
    }
    geometry.setAttribute('fanShirt', new THREE.InstancedBufferAttribute(shirt, 3));
    geometry.setAttribute('fanSkin', new THREE.InstancedBufferAttribute(skin, 3));
    geometry.setAttribute('fanMood', new THREE.InstancedBufferAttribute(mood, 3));
    const mesh = new THREE.InstancedMesh(geometry, this.look.material, capacity);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.count = 0;
    mesh.visible = false;
    return mesh;
  }

  /** Seats a new tier's crowd in random order, so any share of the seats spreads over the whole park, in team colours. */
  setTier(pieces: readonly StadiumPiece[], palette: StadiumPalette) {
    const random = createRandom(pieces.length * 7919 + 17);
    const seats = seatSpots(pieces);
    for (let n = seats.length - 1; n > 0; n--) {
      const k = Math.floor(random() * (n + 1));
      [seats[n], seats[k]] = [seats[k] as CrowdSpot, seats[n] as CrowdSpot];
    }
    this.seats = seats;
    this.rail = seats.length === 0 ? railSpots() : [];
    const team = [palette.seat, palette.trim, palette.glow ?? palette.seat];
    const shirt = () => pick(random, random() < 0.4 ? team : SHIRTS);
    this.uniform = palette.trim;
    this.dress(this.seated, shirt);
    this.fanShirts = Array.from({ length: MAX_STANDING }, shirt);
    seats.slice(0, MAX_FANS).forEach((spot, n) => this.pose(this.seated, n, spot));
    this.seated.instanceMatrix.needsUpdate = true;
    this.shown = -1;
    this.layoutStanding();
  }

  /** The vendors behind every counter, in field space; they are always there while the park has stands. */
  setVendors(vendors: CrowdSpot[]) {
    this.vendors = vendors.slice(0, MAX_STANDING);
    this.shown = -1;
    this.layoutStanding();
  }

  private dress(mesh: THREE.InstancedMesh, shirt: (index: number) => string) {
    const attribute = mesh.geometry.getAttribute('fanShirt') as THREE.InstancedBufferAttribute;
    const colour = new THREE.Color();
    for (let n = 0; n < attribute.count; n++) colour.set(shirt(n)).toArray(attribute.array, n * 3);
    attribute.needsUpdate = true;
  }

  private pose(mesh: THREE.InstancedMesh, index: number, spot: CrowdSpot) {
    this.turn.setFromAxisAngle(this.up, spot.heading);
    this.place.set(spot.x, spot.y, spot.z);
    mesh.setMatrixAt(index, this.matrix.compose(this.place, this.turn, this.size));
  }

  /** Vendors first, in the tier's trim colour, then any fans standing at the rail. */
  private layoutStanding() {
    [...this.vendors, ...this.rail].slice(0, MAX_STANDING).forEach((spot, n) => this.pose(this.standing, n, spot));
    this.standing.instanceMatrix.needsUpdate = true;
    const vendors = this.vendors.length;
    this.dress(this.standing, (n) => (n < vendors ? this.uniform : (this.fanShirts[n] ?? this.uniform)));
  }

  /** Says a game is on (or over, with null) for one source, such as the practice game or a season game. */
  setGame(source: string, kind: GameKind | null) {
    if (kind) this.games.set(source, kind);
    else this.games.delete(source);
  }

  get gameOn(): boolean {
    return this.games.size > 0;
  }

  /** True while a game whose fans buy from the concession stands is on. */
  get selling(): boolean {
    for (const kind of this.games.values()) if (SELLING_GAMES.includes(kind)) return true;
    return false;
  }

  /** The share of the seats filled right now. */
  private get share(): number {
    let share = 0;
    for (const kind of this.games.values()) share = Math.max(share, gameAttendance(kind, this.momentum));
    return share;
  }

  /** Everyone at the game, counted in full even past what is drawn. */
  get attendance(): number {
    return Math.round((this.seats.length || this.rail.length) * this.share);
  }

  cheer(strength = 1) {
    this.look.cheer.value = Math.max(this.look.cheer.value, strength);
  }

  /** Cheers whenever the practice game's runs or hits go up, and when it ends; the noise of it is CrowdNoise's. */
  follow(game: PracticeGameHud | null) {
    crowdNoise.follow(game, this.attendance);
    const score = game ? `${game.away.runs + game.home.runs}:${game.away.hits + game.home.hits}:${game.final ?? ''}` : '';
    const last = this.lastScore;
    this.lastScore = score;
    if (!game || !last || score === last) return;
    const [runs, hits] = last.split(':').map(Number);
    if (game.final || game.away.runs + game.home.runs > (runs ?? 0)) this.cheer(1);
    else if (game.away.hits + game.home.hits > (hits ?? 0)) this.cheer(0.65);
  }

  update(dt: number) {
    crowdNoise.update(dt, this.attendance, this.momentum, this.vendors, this.selling);
    this.look.time.value = (this.look.time.value + dt) % 10_000;
    this.look.cheer.value = Math.max(0, this.look.cheer.value - dt / CHEER_FADE);
    const share = this.share;
    const fans = Math.min(MAX_FANS, Math.round(this.seats.length * share));
    const railed = Math.round(this.rail.length * share);
    const key = fans + railed * 10_000 + this.vendors.length * 10_000_000;
    if (key === this.shown) return;
    this.shown = key;
    this.seated.count = fans;
    this.seated.visible = fans > 0;
    if (fans > 0) this.seated.computeBoundingSphere();
    this.standing.count = Math.min(MAX_STANDING, this.vendors.length + railed);
    this.standing.visible = this.standing.count > 0;
    if (this.standing.visible) this.standing.computeBoundingSphere();
  }
}
