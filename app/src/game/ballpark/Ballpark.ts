import {
  BATTING_PRACTICE_MINUTES,
  BATTING_PRACTICE_PRICE,
  BALLPARK_PRICE,
  FLY_BALL_PRACTICE_MINUTES,
  FLY_BALL_PRACTICE_PRICE,
  GROUND_BALL_PRACTICE_MINUTES,
  GROUND_BALL_PRACTICE_PRICE,
  MAX_DIFFICULTY,
  MIN_DIFFICULTY,
  formatMoney,
  type BatState,
  type Drill,
} from '@owbs/shared';
import * as THREE from 'three';
import type { Avatar } from '../Avatar.js';
import { disposeTree } from '../dispose.js';
import type { Economy } from '../Economy.js';
import type { Player } from '../Player.js';
import type { BallparkHud } from './BallparkHud.js';
import { BallparkField } from './BallparkField.js';
import type { BallparkStep } from './BallparkStep.js';
import type { BoardOption } from './BoardOption.js';
import type { FieldLook } from './FieldLook.js';
import { createBat, reshapeBat } from './bat.js';
import { BattingPractice } from './BattingPractice.js';
import { FLY_BALL_DRILL, GROUND_BALL_DRILL } from './fielding/drills.js';
import type { FieldingDrill } from './fielding/FieldingDrill.js';
import { FieldingPractice } from './fielding/FieldingPractice.js';
import type { PlayerFielder } from './fielding/PlayerFielder.js';
import { BACKSTOP_Z, BATTERS_BOX, BAT_RACK, BOARD, CONTACT_Z, ENTRANCE, STANCE, toField, toWorld } from './field.js';
import { ZONE } from './zone.js';

const REACH = 1.8;
const BOARD_REACH = 3.2;
const STEP_OUT = 0.4;
const STANCE_SETTLE = 0.5;
const CATCHER_EYE = new THREE.Vector3(0, 0.95, -1.25);
const ZONE_CENTRE = new THREE.Vector3((ZONE.left + ZONE.right) / 2, (ZONE.bottom + ZONE.top) / 2, CONTACT_Z);
/** The board key that opens the ballpark management screen once the ballpark is owned. */
export const MANAGE_KEY = 9;
const DIFFICULTY_STEPS: [number, number][] = [
  [3, -10],
  [4, -1],
  [5, 1],
  [6, 10],
];

type BatPlace = 'rack' | 'ground' | 'held';

/** Board keys for the fielding drills, after the batting difficulty steps. */
const DRILL_OPTIONS: [number, FieldingDrill, number, number][] = [
  [7, GROUND_BALL_DRILL, GROUND_BALL_PRACTICE_PRICE, GROUND_BALL_PRACTICE_MINUTES],
  [8, FLY_BALL_DRILL, FLY_BALL_PRACTICE_PRICE, FLY_BALL_PRACTICE_MINUTES],
];

function clock(seconds: number): string {
  const whole = Math.ceil(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** Ties the field, the bat, the board and batting practice to the player. */
export class Ballpark {
  readonly group = new THREE.Group();
  field = new BallparkField();
  private manageId = 0;
  private readonly practice = new BattingPractice();
  private readonly fielding = new FieldingPractice();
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
    this.group.add(this.field.group, this.practice.group, this.fielding.view.group);
    this.putOnRack();
  }

  /** The player's side of fielding practice, which reads the game's input and camera. */
  setPlayerFielder(controller: PlayerFielder) {
    this.fielding.setController(controller);
  }

  /** True while screen movement aims something here (the bat or a throw) instead of turning the camera. */
  get aiming(): boolean {
    return this.batting || this.fielding.aiming;
  }

  /** True while a fielding attempt moves the player's body instead of the walking physics. */
  get drivesBody(): boolean {
    return this.fielding.drivesBody;
  }

  /** The drill running, for the save; batting when none or batting practice is. */
  get drill(): Drill {
    return this.fielding.kind ?? 'batting';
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
    if (this.fielding.aiming) this.fielding.aim(dx, dy);
    else this.practice.aim(dx, dy);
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
      practicing: practice.practicing || this.fielding.active,
      timeLeft: owned || economy.practiceSecondsLeft <= 0 ? null : Math.ceil(economy.practiceSecondsLeft),
      batting: this.batting,
      call: this.fielding.active ? this.fielding.call : practice.call,
      callId: practice.callId + this.fielding.callId,
      homeRunFeet: practice.homeRunFeet,
      homeRunId: practice.homeRunId,
      notice: this.notice,
      noticeId: this.noticeId,
      difficulty: practice.difficulty,
      fielding: this.fielding.drivesBody,
      throwing: this.fielding.aiming,
      ruling: this.fielding.ruling,
      rulingId: this.fielding.rulingId,
      manageId: this.manageId,
    };
  }

  get practicing(): boolean {
    return this.practice.practicing || this.fielding.active;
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
    for (const [key, drill, price, minutes] of DRILL_OPTIONS) {
      const name = `${drill.ball.charAt(0).toUpperCase()}${drill.ball.slice(1)} practice`;
      const running = this.fielding.kind === drill.kind;
      const label = running
        ? `Stop ${drill.ball} practice`
        : owned
          ? `${name}, free on your field`
          : left > 0
            ? `${name}, ${clock(left)} of practice left`
            : `${name}: ${formatMoney(price)} for ${minutes} minutes`;
      options.push({ key, label, disabled: !running && !owned && left <= 0 && economy.money < price });
    }
    if (owned) options.push({ key: MANAGE_KEY, label: 'Ballpark Management', disabled: false });
    return options;
  }

  private say(text: string) {
    this.notice = text;
    this.noticeId++;
  }

  /** Shows a notice from something else at the ballpark, such as buying a plot or the lights switch. */
  announce(text: string) {
    this.say(text);
  }

  /** Rebuilds the field of play in a tier's look; returns the colliders that went and the ones that came. */
  restyleField(look: FieldLook): { removed: THREE.Box3[]; added: THREE.Box3[] } {
    const old = this.field;
    this.field = new BallparkField(look);
    this.group.remove(old.group);
    disposeTree(old.group);
    this.group.add(this.field.group);
    return { removed: old.colliders, added: this.field.colliders };
  }

  choose(option: number) {
    if (!this.boardOpen) return;
    const drill = DRILL_OPTIONS.find(([key]) => key === option)?.[1];
    if (drill) {
      this.chooseDrill(drill);
      return;
    }
    if (option === MANAGE_KEY && this.economy.owns('ballpark')) {
      this.manageId++;
      this.boardOpen = false;
      return;
    }
    if (option === 1 && this.fielding.active) this.fielding.stop();
    if (option === 1) {
      if (this.practice.practicing) this.practice.setActive(false);
      else if (this.economy.startPractice('batting')) this.practice.setActive(true);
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

  private chooseDrill(drill: FieldingDrill) {
    this.boardOpen = false;
    if (this.fielding.kind === drill.kind) {
      this.fielding.stop();
      return;
    }
    if (!this.economy.startPractice(drill.kind)) {
      this.say(`Not enough money for ${drill.ball} practice`);
      return;
    }
    this.startDrill(drill);
  }

  private startDrill(drill: FieldingDrill) {
    this.practice.setActive(false);
    this.batting = false;
    if (this.place === 'held') this.putOnRack();
    this.fielding.start(drill);
  }

  /** Starts practice straight away when loading a save that was mid-session. */
  resumePractice(drill: Drill = 'batting') {
    if (!this.economy.owns('ballpark') && this.economy.practiceSecondsLeft <= 0) return;
    const fielding = DRILL_OPTIONS.find(([, candidate]) => candidate.kind === drill)?.[1];
    if (fielding) this.startDrill(fielding);
    else this.practice.setActive(true);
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
    const step: BallparkStep = { prompt: '', used: false, stance: null, body: null, view: null, cameraYaw: null };
    if (this.fielding.active && !this.practice.practicing && !this.economy.tickPractice(dt)) {
      this.fielding.stop();
      this.say('Practice time is up. Pay at the board for more');
    }
    const fielded = this.fielding.update(dt, avatar, interact, moving);
    if (this.fielding.drivesBody || fielded.used) return fielded;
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

    if (this.fielding.onHold) {
      step.prompt = `E  Next ${this.fielding.ballName}. Stop at the board`;
      if (interact) {
        this.fielding.resume();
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

