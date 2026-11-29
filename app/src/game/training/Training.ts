import { MAX_STAT, STAT_NAMES, formatMoney, type PlayerStats, type Stat } from '@owbs/shared';
import * as THREE from 'three';
import { benchHands, type Avatar } from '../Avatar.js';
import { createBat } from '../ballpark/bat.js';
import type { BatPose } from '../ballpark/BatPose.js';
import { toWorld } from '../ballpark/field.js';
import type { SwingSnapshot } from '../batting/SwingSnapshot.js';
import type { CameraView } from '../CameraView.js';
import { batSizeFactor } from '../stats/effects.js';
import { BenchPress } from './BenchPress.js';
import { CageSwing } from './CageSwing.js';
import { BAR_REST } from './equipment.js';
import { RECOVER_SECONDS, setGain } from './gains.js';
import type { MiniGame } from './MiniGame.js';
import { STATION_NAMES, STATION_STAT } from './stations.js';
import { Treadmill } from './Treadmill.js';
import type { TrainingHud } from './TrainingHud.js';
import type { TrainingSpot } from './TrainingSpot.js';
import type { TrainingStep } from './TrainingStep.js';

const REACH = 1.2;
/** Seconds at a station before movement keys step off it, so keys still held on the way on do not. */
const SETTLE = 0.5;
/** Seconds after a set before a click starts the next, so fast clicking can't run straight into another. */
const REST = 1.5;
const CAGE_BAT = 0.16;
const STANCE_ANGLE = -1.9;
const lerp = THREE.MathUtils.lerp;

function swingPose(p: number): BatPose {
  if (p <= 0) return { angle: STANCE_ANGLE, lift: 1 };
  if (p < 0.4) return { angle: lerp(STANCE_ANGLE, 0, p / 0.4), lift: lerp(1.15, 0.1, p / 0.4) };
  const after = (p - 0.4) / 0.6;
  return { angle: lerp(0, 2.3, after), lift: lerp(0.1, 0.9, after) };
}

function barbell(): THREE.Group {
  const bar = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#c9ccd1', roughness: 0.3, metalness: 0.8 });
  const iron = new THREE.MeshStandardMaterial({ color: '#202225', roughness: 0.5, metalness: 0.4 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.9, 8).rotateZ(Math.PI / 2), steel);
  bar.add(pole);
  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 18).rotateZ(Math.PI / 2), iron);
    plate.position.x = side * 0.75;
    bar.add(plate);
  }
  bar.traverse((child) => {
    child.castShadow = true;
  });
  return bar;
}

/** The weight room and batting cage stations: offers them, runs their mini games and turns a set into stat gains. */
export class Training {
  readonly group = new THREE.Group();
  /** The built facilities' stations, read live every frame. */
  spots: readonly TrainingSpot[] = [];
  /** Pays a station's session fee; false when it cannot be paid. */
  pay: (amount: number) => boolean = () => true;
  private spot: TrainingSpot | null = null;
  private game: MiniGame | null = null;
  private result = '';
  private swing: SwingSnapshot | null = null;
  private rest = 0;
  private held = true;
  private released = false;
  private seated = 0;
  private aimX = 0;
  private aimY = 0;
  private toast = '';
  private toastId = 0;
  private readonly recent: Record<Stat, number> = { strength: 0, contact: 0, speed: 0 };
  private readonly bar = barbell();
  private readonly ball = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), new THREE.MeshStandardMaterial({ color: '#f7f4ec', roughness: 0.5 }));
  private readonly bat = createBat();
  private readonly body = { position: new THREE.Vector3(), heading: 0 };
  private readonly view: CameraView = { from: new THREE.Vector3(), at: new THREE.Vector3() };
  private readonly local = new THREE.Vector3();
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();

  constructor(
    private readonly stats: Readonly<PlayerStats>,
    private readonly onGain: (stat: Stat, value: number) => void,
  ) {
    this.ball.castShadow = true;
    this.ball.visible = false;
    this.bar.visible = false;
    this.group.add(this.bar, this.ball);
  }

  get active(): boolean {
    return this.spot !== null;
  }

  /** True while screen movement aims the cage's bat instead of turning the camera. */
  get aiming(): boolean {
    return this.spot?.station === 'cage' && this.game !== null;
  }

  aim(dx: number, dy: number) {
    this.aimX += dx;
    this.aimY += dy;
  }

  /** Every frame, at a station or not: tiredness wears off and the bar sits on its rack. */
  tick(dt: number) {
    for (const stat of Object.keys(this.recent) as Stat[]) this.recent[stat] = Math.max(0, this.recent[stat] - dt / RECOVER_SECONDS);
    if (this.spot && !this.spots.includes(this.spot)) this.spot = null;
    const bench = this.spots.find((spot) => spot.station === 'bench');
    this.bar.visible = !!bench;
    if (bench && this.spot !== bench) this.placeBar(bench, null);
  }

  /** While walking: the prompt for the station in reach, which interact starts. */
  offer(position: THREE.Vector3, interact: boolean, swinging: boolean): { prompt: string; used: boolean } {
    let near: TrainingSpot | null = null;
    let best = REACH;
    for (const spot of this.spots) {
      const at = toWorld(spot.exit, this.local);
      const distance = Math.hypot(at.x - position.x, at.z - position.z);
      if (distance < best && Math.abs(at.y - position.y) < 1) {
        best = distance;
        near = spot;
      }
    }
    if (!near) return { prompt: '', used: false };
    const stat = STATION_STAT[near.station];
    const fee = near.fee ?? 0;
    const prompt = `E  ${STATION_NAMES[near.station]}: train ${STAT_NAMES[stat]} (${this.stats[stat].toFixed(1)})${fee > 0 ? `, ${formatMoney(fee)} a session` : ''}`;
    if (!interact) return { prompt, used: false };
    if (fee > 0 && !this.pay(fee)) {
      this.toast = `You need ${formatMoney(fee)} for a session`;
      this.toastId++;
      return { prompt, used: true };
    }
    this.spot = near;
    this.held = swinging;
    this.released = false;
    this.seated = 0;
    this.result = '';
    this.start();
    return { prompt: '', used: true };
  }

  private start() {
    const station = this.spot?.station;
    this.aimX = 0;
    this.aimY = 0;
    const { strength, speed, contact } = this.stats;
    this.game = station === 'bench' ? new BenchPress(strength) : station === 'treadmill' ? new Treadmill(speed) : new CageSwing(CAGE_BAT * batSizeFactor(contact), contact);
  }

  /** At a station: runs the set, poses the body and the props, and steps off on interact or once moving. */
  update(dt: number, avatar: Avatar, interact: boolean, moving: boolean, swinging: boolean): TrainingStep {
    const spot = this.spot;
    if (!spot) return { prompt: '', used: false, body: null, view: null };
    const press = swinging && !this.held;
    this.held = swinging;
    if (!moving) this.released = true;
    this.seated += dt;
    if (interact || (moving && this.released && this.seated > SETTLE)) return this.leave(spot, avatar, interact);

    const game = this.game;
    if (game) {
      game.update(dt, press, this.aimX, this.aimY);
      if (game instanceof CageSwing && game.swing) this.swing = game.swing;
      if (game.done) this.finish(spot, game);
    } else {
      this.rest = Math.max(0, this.rest - dt);
      if (press && this.rest === 0) {
        this.result = '';
        this.start();
      }
    }
    this.aimX = 0;
    this.aimY = 0;

    toWorld(spot.position, this.body.position);
    this.body.heading = spot.heading;
    toWorld(spot.view.from, this.view.from);
    toWorld(spot.view.at, this.view.at);
    this.pose(spot, avatar, dt);
    return { prompt: '', used: interact, body: this.body, view: this.view };
  }

  private pose(spot: TrainingSpot, avatar: Avatar, dt: number) {
    const pose = this.game?.pose ?? null;
    avatar.root.position.copy(this.body.position);
    avatar.root.rotation.y = spot.heading;
    if (spot.station === 'treadmill') {
      avatar.update(dt, pose ?? 0, false, false);
      return;
    }
    if (spot.station === 'bench') {
      const lift = pose ?? 1;
      avatar.update(dt, 0, false, false);
      avatar.benching(lift);
      this.placeBar(spot, lift);
      return;
    }
    if (this.bat.parent !== avatar.grip) avatar.grip.add(this.bat);
    avatar.batting(swingPose(pose ?? 0));
    avatar.update(dt, 0, false, false);
    this.placeBall(spot);
  }

  /** On the rack at rest, otherwise in the hands at this lift. */
  private placeBar(spot: TrainingSpot, lift: number | null) {
    this.local.set(BAR_REST.x, lift === null ? BAR_REST.y : benchHands(lift), BAR_REST.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, spot.heading);
    this.bar.position.copy(toWorld(spot.position, this.from)).add(this.local);
    this.bar.rotation.y = spot.heading;
  }

  /** The machine's pitch on its way in, and back out off the bat on a good swing. */
  private placeBall(spot: TrainingSpot) {
    const game = this.game;
    const flight = game instanceof CageSwing ? game.flight : null;
    if (!(game instanceof CageSwing) || flight === null || flight > 2.2) {
      this.ball.visible = false;
      return;
    }
    toWorld(spot.prop, this.from);
    toWorld(spot.target, this.to);
    this.ball.visible = true;
    if (flight <= 1 || game.quality === null) {
      this.ball.position.lerpVectors(this.from, this.to, flight);
      this.ball.position.y += Math.sin(Math.PI * Math.min(1, flight)) * 0.25;
      return;
    }
    const after = flight - 1;
    const quality = game.quality;
    if (quality > 0.1) {
      this.ball.position.lerpVectors(this.to, this.from, Math.min(1, after * (0.8 + quality)));
      this.ball.position.y += after * quality * 2.5 - after * after * 2;
    } else {
      this.ball.position.copy(this.to).addScaledVector(this.from.sub(this.to).setY(0).normalize(), -after * 3);
      this.ball.position.y = Math.max(0.05, this.to.y - after * 1.5);
    }
  }

  private finish(spot: TrainingSpot, game: MiniGame) {
    this.game = null;
    this.rest = REST;
    this.ball.visible = false;
    const stat = STATION_STAT[spot.station];
    const name = STAT_NAMES[stat];
    const before = this.stats[stat];
    const gained = Math.round((before + setGain(before, game.score, this.recent[stat])) * 10) / 10;
    this.recent[stat] += 1;
    const score = `Set score ${Math.round(game.score * 100)}%.`;
    if (gained > before) {
      this.onGain(stat, gained);
      this.toast = `${name} up to ${gained.toFixed(1)}`;
      this.toastId++;
      this.result = `${score} ${name} +${(gained - before).toFixed(1)}, now ${gained.toFixed(1)}.`;
    } else this.result = before >= MAX_STAT ? `${score} ${name} is maxed out.` : `${score} No gain from that one.`;
    if (this.recent[stat] >= 2) this.result += ' Tired: rest a while for bigger gains.';
  }

  private leave(spot: TrainingSpot, avatar: Avatar, used: boolean): TrainingStep {
    this.spot = null;
    this.game = null;
    this.swing = null;
    this.ball.visible = false;
    avatar.benching(null);
    avatar.batting(null);
    this.bat.removeFromParent();
    toWorld(spot.exit, this.body.position);
    this.body.heading = spot.heading;
    return { prompt: '', used, body: this.body, view: null };
  }

  hud(): TrainingHud {
    const spot = this.spot;
    const stat = spot ? STATION_STAT[spot.station] : null;
    return {
      station: spot ? STATION_NAMES[spot.station] : null,
      stat,
      value: stat ? this.stats[stat] : 0,
      game: this.game?.hud() ?? null,
      result: this.result,
      swing: this.swing,
      resting: this.rest > 0,
      toast: this.toast,
      toastId: this.toastId,
    };
  }
}
