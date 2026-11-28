import {
  BATTING_PRACTICE_MINUTES,
  BATTING_PRACTICE_PRICE,
  BALLPARK_PRICE,
  MAX_DIFFICULTY,
  MIN_DIFFICULTY,
  formatMoney,
  type BatState,
} from '@owbs/shared';
import * as THREE from 'three';
import type { Avatar } from '../Avatar.js';
import type { Economy } from '../Economy.js';
import type { Player } from '../Player.js';
import type { BallparkHud } from './BallparkHud.js';
import { BallparkField } from './BallparkField.js';
import type { BallparkStep } from './BallparkStep.js';
import type { BoardOption } from './BoardOption.js';
import { createBat, reshapeBat } from './bat.js';
import { BattingPractice } from './BattingPractice.js';
import { BACKSTOP_Z, BATTERS_BOX, BAT_RACK, BOARD, CONTACT_Z, ENTRANCE, STANCE, toField, toWorld } from './field.js';
import { ZONE } from './zone.js';

const REACH = 1.8;
const BOARD_REACH = 3.2;
const STEP_OUT = 0.4;
const STANCE_SETTLE = 0.5;
const CATCHER_EYE = new THREE.Vector3(0, 0.95, -1.25);
const ZONE_CENTRE = new THREE.Vector3((ZONE.left + ZONE.right) / 2, (ZONE.bottom + ZONE.top) / 2, CONTACT_Z);
const DIFFICULTY_STEPS: [number, number][] = [
  [3, -10],
  [4, -1],
  [5, 1],
  [6, 10],
];

type BatPlace = 'rack' | 'ground' | 'held';

function clock(seconds: number): string {
  const whole = Math.ceil(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** Ties the field, the bat, the board and batting practice to the player. */
export class Ballpark {
  readonly group = new THREE.Group();
  readonly field = new BallparkField();
  private readonly practice = new BattingPractice();
  private readonly bat = createBat(this.practice.bat);
  private batScale = this.practice.bat.scale;
  private place: BatPlace = 'rack';
  private readonly dropped = new THREE.Vector3();
  private batting = false;
  private mustLeaveBox = false;
  private lockedFor = 0;
  private walkReleased = false;
  private boardOpen = false;
  private readonly local = new THREE.Vector3();
  private notice = '';
  private noticeId = 0;

  constructor(private readonly economy: Economy) {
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

  /** True just after the stance locks, and until movement keys held on the way in are let go. */
  get walkLocked(): boolean {
    return this.batting && !(this.walkReleased && this.lockedFor >= STANCE_SETTLE);
  }

  get difficulty(): number {
    return this.practice.difficulty;
  }

  set difficulty(value: number) {
    this.practice.difficulty = value;
    this.fitBat();
  }

  /** Keeps the carried bat the size batting practice swings at this difficulty; true when it changed. */
  private fitBat(): boolean {
    const { bat } = this.practice;
    if (bat.scale === this.batScale) return false;
    this.batScale = bat.scale;
    reshapeBat(this.bat, bat);
    if (this.place === 'ground') this.layDown();
    return true;
  }

  private layDown() {
    this.bat.position.copy(this.dropped).y += 0.002 + this.practice.bat.radius(this.practice.bat.tip);
  }

  /** Screen movement while in the stance moves the bat over the plate instead of the camera. */
  aim(dx: number, dy: number) {
    this.practice.aim(dx, dy);
  }

  /** Extra walls this frame: the entrance closes while the bat is carried. */
  blockers(): THREE.Box3[] {
    return this.holdingBat ? [this.field.gate] : [];
  }

  hud(): BallparkHud {
    const { practice, economy } = this;
    const owned = economy.owns('ballpark');
    return {
      board: this.boardOpen,
      options: this.boardOpen ? this.options() : [],
      owned,
      practicing: practice.practicing,
      timeLeft: owned || economy.practiceSecondsLeft <= 0 ? null : Math.ceil(economy.practiceSecondsLeft),
      batting: this.batting,
      call: practice.call,
      callId: practice.callId,
      homeRunFeet: practice.homeRunFeet,
      homeRunId: practice.homeRunId,
      notice: this.notice,
      noticeId: this.noticeId,
      difficulty: practice.difficulty,
    };
  }

  get practicing(): boolean {
    return this.practice.practicing;
  }

  private options(): BoardOption[] {
    const { economy } = this;
    const owned = economy.owns('ballpark');
    const left = economy.practiceSecondsLeft;
    const practice = this.practice.practicing
      ? 'Stop batting practice'
      : owned
        ? 'Batting practice, free on your field'
        : left > 0
          ? `Resume batting practice, ${clock(left)} left`
          : `Batting practice: ${formatMoney(BATTING_PRACTICE_PRICE)} for ${BATTING_PRACTICE_MINUTES} minutes`;
    const options: BoardOption[] = [
      { key: 1, label: practice, disabled: !this.practice.practicing && !owned && left <= 0 && economy.money < BATTING_PRACTICE_PRICE },
    ];
    if (!owned) {
      options.push({ key: 2, label: `Buy the ballpark: ${formatMoney(BALLPARK_PRICE)}`, disabled: economy.money < BALLPARK_PRICE });
    }
    const level = this.practice.difficulty;
    for (const [key, change] of DIFFICULTY_STEPS) {
      options.push({
        key,
        label: `${change < 0 ? 'Easier' : 'Harder'} by ${Math.abs(change)}`,
        disabled: change < 0 ? level <= MIN_DIFFICULTY : level >= MAX_DIFFICULTY,
      });
    }
    return options;
  }

  private say(text: string) {
    this.notice = text;
    this.noticeId++;
  }

  choose(option: number) {
    if (!this.boardOpen) return;
    if (option === 1) {
      if (this.practice.practicing) this.practice.setActive(false);
      else if (this.economy.startPractice()) this.practice.setActive(true);
      else this.say('Not enough money for batting practice');
    } else if (option === 2 && !this.economy.owns('ballpark')) {
      if (this.economy.buy('ballpark')) this.say('The ballpark is yours. Batting practice is free from now on');
      else this.say('Not enough money to buy the ballpark');
    } else {
      const step = DIFFICULTY_STEPS.find(([key]) => key === option);
      if (!step) return;
      this.practice.difficulty += step[1];
      if (this.fitBat()) this.say(this.batScale === 1 ? 'Regular bat at this difficulty' : `Bigger bat at this difficulty: barrel ${this.batScale}x`);
      return;
    }
    this.boardOpen = false;
  }

  /** Starts practice straight away when loading a save that was mid-session. */
  resumePractice() {
    if (this.economy.owns('ballpark') || this.economy.practiceSecondsLeft > 0) this.practice.setActive(true);
  }

  batState(): BatState {
    const position = this.place === 'ground' ? this.dropped : toWorld(BAT_RACK, new THREE.Vector3());
    return { place: this.place, x: position.x, y: position.y, z: position.z, heading: this.bat.rotation.y - Math.PI / 2 };
  }

  /** Puts the bat back where a save left it; a held bat goes back into the hand. */
  restoreBat(state: BatState, avatar: Avatar) {
    if (state.place === 'ground') {
      this.place = 'ground';
      this.group.add(this.bat);
      this.dropped.set(state.x, state.y, state.z);
      this.layDown();
      this.bat.rotation.set(0, state.heading + Math.PI / 2, 0);
    } else if (state.place === 'held') {
      this.place = 'held';
      this.attach(avatar.hand);
    } else this.putOnRack();
  }

  closeBoard() {
    this.boardOpen = false;
  }

  update(dt: number, player: Player, avatar: Avatar, interact: boolean, moving: boolean, swinging: boolean): BallparkStep {
    const at = toField(player.position, this.local);
    const step: BallparkStep = { prompt: '', used: false, stance: null };
    const inBox = at.x > BATTERS_BOX.x0 && at.x < BATTERS_BOX.x1 && at.z > BATTERS_BOX.z0 && at.z < BATTERS_BOX.z1;
    if (!inBox) this.mustLeaveBox = false;

    if (this.batting) {
      this.lockedFor += dt;
      if (!moving) this.walkReleased = true;
    }
    if (this.batting && moving && !this.walkLocked) {
      this.batting = false;
      this.mustLeaveBox = true;
    } else if (!this.batting && this.holdingBat && inBox && !this.mustLeaveBox && player.onGround) {
      this.batting = true;
      this.boardOpen = false;
      this.lockedFor = 0;
      this.walkReleased = false;
      this.practice.centreAim();
    }

    if (this.practice.practicing && !this.economy.tickPractice(dt)) {
      this.practice.setActive(false);
      this.say('Batting practice time is up. Pay at the board for more');
    }
    const pose = this.practice.update(dt, this.batting, swinging);
    if (this.batting) {
      this.attach(avatar.grip);
      avatar.batting(pose);
      step.stance = {
        spot: toWorld(STANCE),
        heading: -Math.PI / 2,
        focus: toWorld(new THREE.Vector3(0.45, 0, -0.4)),
        view: { from: toWorld(CATCHER_EYE), at: toWorld(ZONE_CENTRE) },
      };
      step.prompt = 'Aim the bat with the mouse, hold left click to load, let go to swing. Walk to step out';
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
    this.layDown();
    this.bat.rotation.set(0, player.heading + Math.PI / 2, 0);
  }
}

