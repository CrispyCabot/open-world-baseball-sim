import * as THREE from 'three';
import type { Avatar } from '../Avatar.js';
import type { Player } from '../Player.js';
import type { BallparkHud } from './BallparkHud.js';
import { BallparkField } from './BallparkField.js';
import type { BallparkStep } from './BallparkStep.js';
import { createBat } from './bat.js';
import { BattingPractice } from './BattingPractice.js';
import { BACKSTOP_Z, BATTERS_BOX, BAT_RACK, BOARD, ENTRANCE, STANCE, toField, toWorld } from './field.js';

const REACH = 1.8;
const BOARD_REACH = 3.2;
const STEP_OUT = 0.4;

type BatPlace = 'rack' | 'ground' | 'held';

/** Ties the field, the bat, the board and batting practice to the player. */
export class Ballpark {
  readonly group = new THREE.Group();
  readonly field = new BallparkField();
  private readonly practice = new BattingPractice();
  private readonly bat = createBat();
  private place: BatPlace = 'rack';
  private readonly dropped = new THREE.Vector3();
  private batting = false;
  private mustLeaveBox = false;
  private boardOpen = false;
  private readonly local = new THREE.Vector3();

  constructor() {
    this.group.add(this.field.group, this.practice.group);
    this.putOnRack();
  }

  get colliders(): THREE.Box3[] {
    return this.field.colliders;
  }

  get holdingBat(): boolean {
    return this.place === 'held';
  }

  get inStance(): boolean {
    return this.batting;
  }

  /** Extra walls this frame: the entrance closes while the bat is carried. */
  blockers(): THREE.Box3[] {
    return this.holdingBat ? [this.field.gate] : [];
  }

  hud(power: number): BallparkHud {
    const { practice } = this;
    return {
      board: this.boardOpen,
      practicing: practice.practicing,
      batting: this.batting,
      power,
      call: practice.call,
      callId: practice.callId,
      homeRunFeet: practice.homeRunFeet,
      homeRunId: practice.homeRunId,
    };
  }

  get charge(): number {
    return this.practice.charge ?? -1;
  }

  choose(option: number) {
    if (!this.boardOpen) return;
    if (option === 1) this.practice.setActive(!this.practice.practicing);
    this.boardOpen = false;
  }

  closeBoard() {
    this.boardOpen = false;
  }

  update(dt: number, player: Player, avatar: Avatar, interact: boolean, moving: boolean, swinging: boolean): BallparkStep {
    const at = toField(player.position, this.local);
    const step: BallparkStep = { prompt: '', used: false, stance: null };
    const inBox = at.x > BATTERS_BOX.x0 && at.x < BATTERS_BOX.x1 && at.z > BATTERS_BOX.z0 && at.z < BATTERS_BOX.z1;
    if (!inBox) this.mustLeaveBox = false;

    if (this.batting && moving) {
      this.batting = false;
      this.mustLeaveBox = true;
    } else if (!this.batting && this.holdingBat && inBox && !this.mustLeaveBox && player.onGround) {
      this.batting = true;
      this.boardOpen = false;
    }

    const pose = this.practice.update(dt, this.batting, swinging);
    if (this.batting) {
      this.attach(avatar.grip);
      avatar.batting(pose);
      step.stance = {
        spot: toWorld(STANCE),
        heading: -Math.PI / 2,
        focus: toWorld(new THREE.Vector3(0.45, 0, -0.4)),
      };
      step.prompt = 'Hold left click to load, let go to swing. Walk to step out';
      return step;
    }
    avatar.batting(null);
    if (this.holdingBat) this.attach(avatar.hand);

    const toBoard = Math.hypot(at.x - BOARD.x, at.z - BOARD.z);
    if (this.boardOpen && (toBoard > BOARD_REACH + 1.5 || interact)) {
      this.boardOpen = false;
      step.used = interact;
      return step;
    }
    if (this.boardOpen) return step;

    if (toBoard < BOARD_REACH) {
      step.prompt = 'E  Read the ballpark board';
      if (interact) {
        this.boardOpen = true;
        step.used = true;
      }
      return step;
    }

    if (this.holdingBat) {
      const nearGate = at.z < BACKSTOP_Z + 2.5 && at.x > ENTRANCE[0] - 1.5 && at.x < ENTRANCE[1] + 1.5;
      const nearRack = Math.hypot(at.x - BAT_RACK.x, at.z - BAT_RACK.z) < REACH + 0.6;
      step.prompt = nearGate ? 'Set the bat down before you leave' : nearRack ? 'E  Put the bat back' : 'E  Set the bat down';
      if (interact && !inBox) {
        if (nearRack) this.putOnRack();
        else this.putDown(player);
        step.used = true;
      }
      return step;
    }

    const batSpot = this.place === 'rack' ? BAT_RACK : toField(this.dropped, new THREE.Vector3());
    if (Math.hypot(at.x - batSpot.x, at.z - batSpot.z) < REACH && Math.abs(at.y - batSpot.y) < 1) {
      step.prompt = 'E  Pick up the bat';
      if (interact) {
        this.place = 'held';
        this.attach(avatar.hand);
        this.bat.position.set(0, 0, 0);
        this.bat.rotation.set(0, 0, 0);
        step.used = true;
      }
    }
    return step;
  }

  private attach(parent: THREE.Object3D) {
    if (this.bat.parent === parent) return;
    parent.add(this.bat);
    this.bat.position.set(0, 0, 0);
    this.bat.rotation.set(0, 0, 0);
  }

  private putOnRack() {
    this.place = 'rack';
    this.group.add(this.bat);
    toWorld(BAT_RACK, this.bat.position).add(new THREE.Vector3(0.25, 0.08, 0.05));
    this.bat.rotation.set(-1.79, 0, 0);
  }

  private putDown(player: Player) {
    this.place = 'ground';
    this.group.add(this.bat);
    this.dropped.copy(player.position).add(new THREE.Vector3(Math.sin(player.heading) * 0.6, 0, Math.cos(player.heading) * 0.6));
    this.bat.position.copy(this.dropped).add(new THREE.Vector3(0, 0.035, 0));
    this.bat.rotation.set(0, player.heading + Math.PI / 2, 0);
  }
}

