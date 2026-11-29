import {
  BALLPARK_PRICE,
  MAX_DIFFICULTY,
  MIN_DIFFICULTY,
  PRACTICE_MINUTES,
  PRACTICE_PRICE,
  SEASON_INNINGS,
  formatMoney,
  type BatState,
  type Drill,
  type PlayerStats,
  type ThrowMode,
} from '@owbs/shared';
import * as THREE from 'three';
import type { Avatar } from '../Avatar.js';
import { disposeTree } from '../dispose.js';
import type { Economy } from '../Economy.js';
import type { ControlContext } from '../onFoot/ControlContext.js';
import type { Player } from '../Player.js';
import type { BallparkHud } from './BallparkHud.js';
import { BallparkField } from './BallparkField.js';
import type { BatRack } from './BatRack.js';
import type { BallparkStep } from './BallparkStep.js';
import type { BoardOption } from './BoardOption.js';
import type { FieldLook } from './FieldLook.js';
import { createBat, reshapeBat } from './bat.js';
import { BattingPractice } from './BattingPractice.js';
import { STANCE_PROMPT, holdStance } from './PlayerAtBat.js';
import { FLY_BALL_DRILL, GROUND_BALL_DRILL } from './fielding/drills.js';
import type { FieldingDrill } from './fielding/FieldingDrill.js';
import { FieldingPractice } from './fielding/FieldingPractice.js';
import type { PlayerFielder } from './fielding/PlayerFielder.js';
import { PitchingPractice } from './pitching/PitchingPractice.js';
import { PLAYABLE, POSITION_NAMES } from '../practiceGame/lineup.js';
import type { SeasonGameSetup } from '../practiceGame/SeasonGameSetup.js';
import { PracticeGame, towardFirst } from '../practiceGame/PracticeGame.js';
import type { Team } from '../team/Team.js';
import type { PracticeRep } from '../schedule/PracticeRep.js';
import { FIELDING_QUALITY, HIT_QUALITY, PITCHING_QUALITY } from '../schedule/repQuality.js';
import { BACKSTOP_Z, BATTERS_BOX, BAT_RACK, BOARD, ENTRANCE, SANDLOT_SHAPE, fenceReach, setFieldShape, toField, toWorld } from './field.js';
import type { ManageTab } from './management/ManageTab.js';

const REACH = 1.8;
const BOARD_REACH = 3.2;
const STEP_OUT = 0.4;
const STANCE_SETTLE = 0.5;
/** The board key that opens the ballpark management screen once the ballpark is owned. */
export const MANAGE_KEY = 9;
const BUY_TIME_KEY = 1;
const BATTING_KEY = 2;
const PITCHING_KEY = 5;
const DIFFICULTY_KEY = 6;
const BUY_PARK_KEY = 7;
const GAME_KEY = 8;
/** Once the ballpark is owned, the key that bought it starts the team's next season game. */
const SEASON_KEY = 7;
/** On the practice game screen: positions from 1, then the entire game setting and back. */
const ENTIRE_KEY = 9;
/** Fielding practices on the main screen, after batting. */
const DRILL_OPTIONS: [number, FieldingDrill][] = [
  [3, GROUND_BALL_DRILL],
  [4, FLY_BALL_DRILL],
];
/** On the difficulty screen: which practice the steps change, the steps, the throwing setting and back. */
const TUNED: [number, Drill, string][] = [
  [1, 'batting', 'Batting'],
  [2, 'groundBalls', 'Ground balls'],
  [3, 'flyBalls', 'Fly balls'],
  [4, 'pitching', 'Pitching'],
];
const DIFFICULTY_STEPS: [number, number][] = [
  [5, -10],
  [6, -1],
  [7, 1],
  [8, 10],
];
const THROW_KEY = 9;
const BACK_KEY = 0;
const THROW_LABELS: Record<ThrowMode, string> = {
  manual: 'Throwing: Manual, you aim the throw and its power',
  automatic: 'Throwing: Automatic, pick a fielder and the ball goes to them',
};

type BatPlace = 'rack' | 'ground' | 'held';

/** The field's own rack, used until the dugouts hold the bats. */
const FIELD_RACK: BatRack = { at: BAT_RACK.clone().add(new THREE.Vector3(0.25, 0.08, 0.05)), heading: 0 };
const RACK_LEAN = -1.79;
/** Where the bat lands when the batter drops it to run, in field space beside the plate, and how it lies. */
const BAT_AT_PLATE = new THREE.Vector3(0.75, 0, -0.75);
const BAT_AT_PLATE_HEADING = 2.3;

/** A new game starts on the sandlot, whatever park an earlier game on this page left in use. */
function sandlotField(): BallparkField {
  setFieldShape(SANDLOT_SHAPE);
  return new BallparkField();
}
type BoardScreen = 'main' | 'difficulty' | 'game' | 'season';

function entireLabel(entire: boolean): string {
  return `Play entire game: ${entire ? 'On, every pitch is played' : 'Off, only plays you are in'}`;
}

function clock(seconds: number): string {
  const whole = Math.ceil(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** Ties the field, the bat, the board and batting practice to the player. */
export class Ballpark {
  readonly group = new THREE.Group();
  field = sandlotField();
  private manageId = 0;
  private manageTab: ManageTab = 'ballpark';
  private readonly practice = new BattingPractice();
  private readonly fielding = new FieldingPractice();
  private readonly pitching = new PitchingPractice();
  private readonly game = new PracticeGame();
  /** Play entire game for practice and scouted games; season games keep their own setting on the team. */
  practiceEntire = false;
  /** Each scored practice rep, for the scouts. */
  onRep: (rep: PracticeRep) => void = () => {};
  private readonly seen = { hit: 0, fielding: 0, pitching: 0 };
  private team: Team | null = null;
  private readonly bat = createBat(this.practice.bat);
  private batScale = this.practice.bat.scale;
  private place: BatPlace = 'rack';
  private readonly dropped = new THREE.Vector3();
  /** Every rack holds a bat except the one the loose bat came from while it is out. */
  private racks: BatRack[] = [FIELD_RACK];
  private rack = 0;
  private spares: THREE.Group[] = [];
  private batting = false;
  /** The bat lies by the plate where batting practice's batter dropped it to run, ready to take up again in the box. */
  private batAtPlate = false;
  private mustLeaveBox = false;
  private lockedFor = 0;
  private walkReleased = false;
  private boardOpen = false;
  private screen: BoardScreen = 'main';
  private tuning: Drill = 'batting';
  private readonly local = new THREE.Vector3();
  private notice = '';
  private noticeId = 0;

  constructor(private readonly economy: Economy) {
    this.group.add(this.field.group, this.practice.group, this.fielding.view.group, this.pitching.group, this.game.group);
    this.putOnRack();
  }

  /** The player's side of fielding practice, which reads the game's input and camera. */
  setPlayerFielder(controller: PlayerFielder) {
    this.fielding.setController(controller);
    this.game.setController(controller);
  }

  /** Opens the management screen on a tab; from the offices' desk Play waits for the player to walk into the ballpark. */
  openManagement(tab: ManageTab, office = tab === 'team') {
    this.team?.open(office);
    this.manageTab = tab;
    this.manageId++;
  }

  /** True on the field of play, inside the fence, where a season game queued from the offices starts. */
  inPark(world: THREE.Vector3): boolean {
    const at = toField(world, this.local);
    return at.z > BACKSTOP_Z && at.y < 2.5 && Math.hypot(at.x, at.z) < fenceReach(at.x, at.z);
  }

  /** The team whose season games the board starts. */
  setTeam(team: Team) {
    this.team = team;
  }

  /** True while a game of any kind is on and not yet over. */
  get gameOn(): boolean {
    return this.game.active && !this.game.over;
  }

  /** The kind of the season, playoff or scouted game on (or just over), or null for none or a practice game. */
  get scheduledKind(): SeasonGameSetup['kind'] | null {
    return this.game.active ? this.game.kind : null;
  }

  /** Starts the team's next season game with the player at a position; false when there is none to start. */
  playSeasonGame(position: (typeof PLAYABLE)[number]): boolean {
    const setup = this.team?.begin();
    if (!setup || !this.team) return false;
    this.playScheduled(position, setup, this.team.entire);
    return true;
  }

  /** Starts a season or scouted game with the player at a position, every pitch or only their plays. */
  playScheduled(position: (typeof PLAYABLE)[number], setup: SeasonGameSetup, entire: boolean) {
    this.closeBoard();
    this.game.stop();
    this.game.entire = entire;
    this.startGame(position, setup);
  }

  /** Reads each new rep of batting, fielding and pitching practice once and scores it for the scouts. */
  private watchReps() {
    const { practice, fielding, pitching, seen } = this;
    if (practice.hitId !== seen.hit) {
      seen.hit = practice.hitId;
      const kind = practice.hitKind;
      if (kind && practice.practicing && !fielding.active) this.onRep({ drill: 'batting', quality: HIT_QUALITY[kind], weight: 1 });
    }
    if (fielding.rulingId !== seen.fielding) {
      seen.fielding = fielding.rulingId;
      const drill = fielding.kind;
      if (drill && fielding.active) this.onRep({ drill, quality: FIELDING_QUALITY[fielding.ruling] ?? 0, weight: 1 });
    }
    if (pitching.rulingId !== seen.pitching) {
      seen.pitching = pitching.rulingId;
      if (pitching.ruling && pitching.active) this.onRep({ drill: 'pitching', quality: PITCHING_QUALITY[pitching.ruling] ?? 0, weight: 1 });
    }
  }

  /** What a batted ball out of the park runs into: `solid` says whether a world point is inside a building or stand. */
  setObstacles(solid: (world: THREE.Vector3) => boolean) {
    const world = new THREE.Vector3();
    this.practice.blocked = (point) => solid(toWorld(point, world));
  }

  /** The player's stats, read live by batting, fielding and pitching; call again after they change to refit the bat. */
  setPlayerStats(stats: Readonly<PlayerStats>) {
    this.practice.stats = stats;
    this.fielding.stats = stats;
    this.pitching.stats = stats;
    this.game.stats = stats;
    this.practice.fitBat();
    this.fitBat();
  }

  /** True while screen movement aims something here (the bat or a throw) instead of turning the camera. */
  get aiming(): boolean {
    return this.batting || this.fielding.aiming || this.pitching.aiming || this.game.aiming;
  }

  /** True while a fielding attempt or the mound moves the player's body instead of the walking physics. */
  get drivesBody(): boolean {
    return this.fielding.drivesBody || this.pitching.drivesBody || this.game.drivesBody;
  }

  /** The context the ballpark holds the controls in, or null while the player is simply on foot here. */
  get context(): ControlContext | null {
    const game = this.game.context;
    if (game) return game;
    if (this.pitching.drivesBody) return 'pitching';
    if (this.fielding.aiming) return 'throwing';
    if (this.fielding.drivesBody) return 'fielding';
    if (this.practice.live && !this.batting) return 'baserunning';
    if (this.batting) return 'batting';
    if (this.boardOpen) return 'board';
    return null;
  }

  /** The drill running, for the save; batting when none or batting practice is. A practice game is never saved. */
  get drill(): Drill {
    return this.fielding.kind ?? (this.pitching.active ? 'pitching' : 'batting');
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

  get groundBallDifficulty(): number {
    return this.fielding.difficulty.groundBalls;
  }

  set groundBallDifficulty(value: number) {
    this.fielding.difficulty.groundBalls = THREE.MathUtils.clamp(Math.round(value), MIN_DIFFICULTY, MAX_DIFFICULTY);
  }

  get flyBallDifficulty(): number {
    return this.fielding.difficulty.flyBalls;
  }

  set flyBallDifficulty(value: number) {
    this.fielding.difficulty.flyBalls = THREE.MathUtils.clamp(Math.round(value), MIN_DIFFICULTY, MAX_DIFFICULTY);
  }

  get pitchingDifficulty(): number {
    return this.pitching.difficulty;
  }

  set pitchingDifficulty(value: number) {
    this.pitching.difficulty = value;
  }

  get throwMode(): ThrowMode {
    return this.fielding.throwMode;
  }

  set throwMode(mode: ThrowMode) {
    this.fielding.throwMode = mode;
  }

  private levelOf(drill: Drill): number {
    switch (drill) {
      case 'batting':
        return this.difficulty;
      case 'groundBalls':
        return this.groundBallDifficulty;
      case 'flyBalls':
        return this.flyBallDifficulty;
      case 'pitching':
        return this.pitchingDifficulty;
    }
  }

  private setLevel(drill: Drill, value: number) {
    if (drill === 'batting') this.difficulty = value;
    else if (drill === 'groundBalls') this.groundBallDifficulty = value;
    else if (drill === 'flyBalls') this.flyBallDifficulty = value;
    else this.pitchingDifficulty = value;
  }

  /** Keeps the carried bat the size batting practice swings at this difficulty; true when it changed. */
  private fitBat(): boolean {
    const { bat } = this.practice;
    if (bat.scale === this.batScale) return false;
    this.batScale = bat.scale;
    reshapeBat(this.bat, bat);
    for (const spare of this.spares) reshapeBat(spare, bat);
    if (this.place === 'ground') this.layDown();
    return true;
  }

  private layDown() {
    this.bat.position.copy(this.dropped).y += 0.002 + this.practice.bat.radius(this.practice.bat.tip);
  }

  /** Screen movement while in the stance moves the bat over the plate instead of the camera. */
  aim(dx: number, dy: number) {
    if (this.game.aiming) this.game.aim(dx, dy);
    else if (this.pitching.aiming) this.pitching.aim(dx, dy);
    else if (this.fielding.aiming) this.fielding.aim(dx, dy);
    else this.practice.aim(dx, dy);
  }

  /** Extra walls this frame: the entrance closes while the bat is carried. */
  blockers(): THREE.Box3[] {
    return this.holdingBat ? this.field.gates : [];
  }

  hud(): BallparkHud {
    const { practice, economy, game } = this;
    const owned = economy.owns('ballpark');
    const titles: Record<BoardScreen, string> = { main: 'Ballpark board', difficulty: 'Difficulty', game: 'Practice game', season: 'Season game' };
    const screens: Record<BoardScreen, () => BoardOption[]> = {
      main: () => this.options(),
      difficulty: () => this.difficultyOptions(),
      game: () => this.gameOptions(),
      season: () => this.seasonOptions(),
    };
    return {
      board: this.boardOpen,
      boardTitle: titles[this.screen],
      boardNote: this.boardNote(),
      options: this.boardOpen ? screens[this.screen]() : [],
      owned,
      practicing: this.practicing || game.active,
      timeLeft: owned || economy.practiceSecondsLeft <= 0 || (game.seasonal && !this.practicing) ? null : Math.ceil(economy.practiceSecondsLeft),
      batting: this.batting || game.batting,
      swing: game.snapshot ?? practice.snapshot,
      call: game.active ? game.call : this.fielding.active ? this.fielding.call : this.pitching.active ? this.pitching.call : practice.call,
      callId: practice.callId + this.fielding.callId + this.pitching.callId + game.callId,
      homeRunFeet: practice.homeRunFeet,
      homeRunId: practice.homeRunId,
      notice: this.notice,
      noticeId: this.noticeId,
      throwing: this.fielding.aiming || game.throwing,
      autoThrow: (this.fielding.aiming && this.fielding.throwMode === 'automatic') || game.autoThrow,
      ruling: game.active ? game.ruling : this.pitching.active ? this.pitching.ruling : this.fielding.ruling,
      rulingId: this.fielding.rulingId + this.pitching.rulingId + game.rulingId,
      pitching: game.pitchingHud() ?? this.pitching.hud(),
      game: game.hud(),
      manageId: this.manageId,
      manageTab: this.manageTab,
    };
  }

  get practicing(): boolean {
    return this.practice.practicing || this.fielding.active || this.pitching.active;
  }

  private boardNote(): string {
    if (!this.boardOpen) return '';
    if (this.screen === 'difficulty') return 'Pick a practice, then make it easier or harder. Every practice keeps its own level.';
    if (this.screen === 'game') return 'Three innings against a team of bots, with bots playing the rest of your side and a bot catching. Pick your position to start.';
    if (this.screen === 'season') {
      const next = this.team?.nextGame();
      return next
        ? `${next.title} against the ${next.opponent}, level ${next.opponentLevel}: ${SEASON_INNINGS} innings, your own team round you and a bot catching. Pick your position to start.`
        : 'No season game to play. Start a season in Ballpark Management.';
    }
    if (this.economy.owns('ballpark')) return 'You own this ballpark: every practice is free.';
    const left = this.economy.practiceSecondsLeft;
    return left > 0 ? `${clock(left)} of practice time left, for any practice.` : 'Purchase practice time to start any practice.';
  }

  private options(): BoardOption[] {
    const { economy } = this;
    const owned = economy.owns('ballpark');
    const ready = economy.canPractice;
    const options: BoardOption[] = [];
    if (!owned) {
      options.push({
        key: BUY_TIME_KEY,
        label: `Purchase practice time: ${formatMoney(PRACTICE_PRICE)} for ${PRACTICE_MINUTES} minutes`,
        disabled: economy.money < PRACTICE_PRICE,
      });
    }
    const batting = this.practice.practicing;
    options.push({ key: BATTING_KEY, label: batting ? 'Stop batting practice' : 'Batting practice', disabled: !batting && !ready });
    for (const [key, drill] of DRILL_OPTIONS) {
      const running = this.fielding.kind === drill.kind;
      const name = `${drill.ball.charAt(0).toUpperCase()}${drill.ball.slice(1)} practice`;
      options.push({ key, label: running ? `Stop ${drill.ball} practice` : name, disabled: !running && !ready });
    }
    const pitching = this.pitching.active;
    options.push({ key: PITCHING_KEY, label: pitching ? 'Stop pitching practice' : 'Pitching practice', disabled: !pitching && !ready });
    options.push({ key: DIFFICULTY_KEY, label: 'Difficulty', disabled: false });
    if (!owned) {
      options.push({ key: BUY_PARK_KEY, label: `Buy the ballpark: ${formatMoney(BALLPARK_PRICE)}`, disabled: economy.money < BALLPARK_PRICE });
    }
    const playing = this.gameOn;
    if (owned) {
      const next = this.team?.nextGame() ?? null;
      const when = next && !next.due ? `, ${next.when}` : '';
      const label = next ? `Season ${next.title.toLowerCase()}: against the ${next.opponent}${when}` : 'Season game: start a season in Ballpark Management';
      options.push({ key: SEASON_KEY, label, disabled: !next?.due || playing });
    }
    const kind = this.game.kind;
    const ending = kind === 'scouted' ? 'Leave the scouted game: no pay' : kind ? 'End season game: simulate the rest' : 'End practice game';
    options.push({ key: GAME_KEY, label: playing ? ending : 'Play a practice game', disabled: !playing && !ready });
    if (owned) options.push({ key: MANAGE_KEY, label: 'Ballpark Management', disabled: false });
    return options;
  }

  private gameOptions(): BoardOption[] {
    const options: BoardOption[] = PLAYABLE.map((position, index) => ({ key: index + 1, label: `Play ${POSITION_NAMES[position].toLowerCase()}`, disabled: !this.economy.canPractice }));
    options.push({ key: ENTIRE_KEY, label: entireLabel(this.practiceEntire), disabled: false, selected: this.practiceEntire });
    options.push({ key: BACK_KEY, label: 'Back', disabled: false });
    return options;
  }

  private seasonOptions(): BoardOption[] {
    const ready = !!this.team?.nextGame()?.due && !this.gameOn;
    const options: BoardOption[] = PLAYABLE.map((position, index) => ({ key: index + 1, label: `Play ${POSITION_NAMES[position].toLowerCase()}`, disabled: !ready }));
    const entire = this.team?.entire ?? false;
    options.push({ key: ENTIRE_KEY, label: entireLabel(entire), disabled: false, selected: entire });
    options.push({ key: BACK_KEY, label: 'Back', disabled: false });
    return options;
  }

  private chooseSeason(option: number) {
    const position = PLAYABLE[option - 1];
    if (option === ENTIRE_KEY && this.team) this.team.entire = !this.team.entire;
    else if (option === BACK_KEY) this.screen = 'main';
    else if (position && !this.playSeasonGame(position)) this.say('No season game to play. Start a season in Ballpark Management');
  }

  private chooseGame(option: number) {
    const position = PLAYABLE[option - 1];
    if (option === ENTIRE_KEY) this.practiceEntire = !this.practiceEntire;
    else if (option === BACK_KEY) this.screen = 'main';
    else if (position) {
      if (!this.economy.canPractice) {
        this.say('Purchase practice time first');
        return;
      }
      this.closeBoard();
      this.game.entire = this.practiceEntire;
      this.startGame(position);
    }
  }

  private startGame(position: (typeof PLAYABLE)[number], season: SeasonGameSetup | null = null) {
    this.practice.setActive(false);
    this.fielding.stop();
    this.pitching.stop();
    this.batting = false;
    if (this.place === 'held') this.putOnRack();
    this.game.start(position, this.difficulty, this.pitchingDifficulty, this.flyBallDifficulty, this.practice.bat, season);
  }

  private difficultyOptions(): BoardOption[] {
    const options: BoardOption[] = TUNED.map(([key, drill, name]) => ({
      key,
      label: `${name}: ${this.levelOf(drill)} of ${MAX_DIFFICULTY}`,
      disabled: false,
      selected: drill === this.tuning,
    }));
    const level = this.levelOf(this.tuning);
    for (const [key, change] of DIFFICULTY_STEPS) {
      options.push({
        key,
        label: `${change < 0 ? 'Easier' : 'Harder'} by ${Math.abs(change)}`,
        disabled: change < 0 ? level <= MIN_DIFFICULTY : level >= MAX_DIFFICULTY,
      });
    }
    options.push({ key: THROW_KEY, label: THROW_LABELS[this.throwMode], disabled: false });
    options.push({ key: BACK_KEY, label: 'Back', disabled: false });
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

  /** Ends every practice, as when the infield is rebuilt at another size under them. */
  stopPractices() {
    this.practice.setActive(false);
    this.fielding.stop();
    this.pitching.stop();
    this.game.stop();
  }

  /** Rebuilds the field of play in a tier's look, with or without its own bat rack; returns the colliders that went and came. */
  restyleField(look: FieldLook, rack: boolean): { removed: THREE.Box3[]; added: THREE.Box3[] } {
    const old = this.field;
    this.field = new BallparkField(look, rack);
    this.group.remove(old.group);
    disposeTree(old.group);
    this.group.add(this.field.group);
    return { removed: old.colliders, added: this.field.colliders };
  }

  /** A number key or a board option; with the board shut, a number picks the pitch on the mound. */
  choose(option: number) {
    if (!this.boardOpen) {
      if (!this.game.pick(option)) this.pitching.pick(option);
      return;
    }
    if (this.screen === 'difficulty') {
      this.chooseDifficulty(option);
      return;
    }
    if (this.screen === 'game') {
      this.chooseGame(option);
      return;
    }
    if (this.screen === 'season') {
      this.chooseSeason(option);
      return;
    }
    const drill = DRILL_OPTIONS.find(([key]) => key === option)?.[1];
    if ((drill || option === BATTING_KEY || option === PITCHING_KEY) && this.gameOn && this.game.seasonal) {
      this.say('Finish the game on first');
      return;
    }
    if (drill) {
      this.chooseDrill(drill);
      return;
    }
    const owned = this.economy.owns('ballpark');
    if (option === MANAGE_KEY && owned) {
      this.openManagement('ballpark');
      this.closeBoard();
    } else if (option === BUY_TIME_KEY && !owned) {
      if (this.economy.buyPractice()) this.say(`${PRACTICE_MINUTES} minutes of practice time added, for any practice`);
      else this.say('Not enough money for practice time');
    } else if (option === BATTING_KEY) {
      if (this.practice.practicing) this.practice.setActive(false);
      else if (this.economy.canPractice) {
        this.fielding.stop();
        this.pitching.stop();
        this.game.stop();
        this.practice.setActive(true);
      } else {
        this.say('Purchase practice time first');
        return;
      }
      this.closeBoard();
    } else if (option === SEASON_KEY && owned) {
      if (this.gameOn) this.say('Finish the game on first');
      else this.screen = 'season';
    } else if (option === GAME_KEY) {
      if (this.game.active && !this.game.over) {
        if (this.game.seasonal && this.game.kind !== 'scouted') this.say('The rest of the game is simulated. The result comes up when it is done');
        this.game.end();
        this.closeBoard();
      } else if (this.economy.canPractice) {
        this.game.stop();
        this.screen = 'game';
      } else this.say('Purchase practice time first');
    } else if (option === PITCHING_KEY) {
      this.choosePitching();
    } else if (option === DIFFICULTY_KEY) {
      this.screen = 'difficulty';
    } else if (option === BUY_PARK_KEY && !owned) {
      if (this.economy.buy('ballpark')) this.say('The ballpark is yours, and so is its team. Every practice is free. Run the team from Ballpark Management');
      else this.say('Not enough money to buy the ballpark');
    }
  }

  private chooseDifficulty(option: number) {
    const tuned = TUNED.find(([key]) => key === option);
    if (tuned) {
      this.tuning = tuned[1];
      return;
    }
    if (option === THROW_KEY) {
      this.throwMode = this.throwMode === 'manual' ? 'automatic' : 'manual';
      return;
    }
    if (option === BACK_KEY) {
      this.screen = 'main';
      return;
    }
    const step = DIFFICULTY_STEPS.find(([key]) => key === option);
    if (!step) return;
    this.setLevel(this.tuning, this.levelOf(this.tuning) + step[1]);
    if (this.tuning === 'batting' && this.fitBat()) this.say(this.batScale === 1 ? 'Regular bat at this difficulty' : `Bigger bat at this difficulty: barrel ${this.batScale}x`);
  }

  private chooseDrill(drill: FieldingDrill) {
    if (this.fielding.kind === drill.kind) {
      this.closeBoard();
      this.fielding.stop();
      return;
    }
    if (!this.economy.canPractice) {
      this.say('Purchase practice time first');
      return;
    }
    this.closeBoard();
    this.startDrill(drill);
  }

  private startDrill(drill: FieldingDrill) {
    this.practice.setActive(false);
    this.pitching.stop();
    this.game.stop();
    this.batting = false;
    if (this.place === 'held') this.putOnRack();
    this.fielding.start(drill);
  }

  private choosePitching() {
    if (this.pitching.active) {
      this.closeBoard();
      this.pitching.stop();
      return;
    }
    if (!this.economy.canPractice) {
      this.say('Purchase practice time first');
      return;
    }
    this.closeBoard();
    this.startPitching();
  }

  private startPitching() {
    this.practice.setActive(false);
    this.fielding.stop();
    this.game.stop();
    this.batting = false;
    if (this.place === 'held') this.putOnRack();
    this.pitching.start();
  }

  /** Starts practice straight away when loading a save that was mid-session. */
  resumePractice(drill: Drill = 'batting') {
    if (!this.economy.canPractice) return;
    const fielding = DRILL_OPTIONS.find(([, candidate]) => candidate.kind === drill)?.[1];
    if (fielding) this.startDrill(fielding);
    else if (drill === 'pitching') this.startPitching();
    else this.practice.setActive(true);
  }

  /** Swaps the racks the bats stand in (the dugouts' once built, null for the field's own), keeping a racked bat in the nearest. */
  setRacks(racks: BatRack[] | null) {
    const from = toWorld(this.racks[this.rack]?.at ?? FIELD_RACK.at, new THREE.Vector3());
    for (const spare of this.spares) {
      this.group.remove(spare);
      for (const child of spare.children) if (child instanceof THREE.Mesh) child.geometry.dispose();
    }
    this.racks = racks ?? [FIELD_RACK];
    this.rack = this.nearestRack(from);
    this.spares = this.racks.map((rack) => {
      const spare = createBat(this.practice.bat);
      this.standIn(spare, rack);
      this.group.add(spare);
      return spare;
    });
    if (this.place === 'rack') this.putOnRack(this.rack);
    else this.showSpares();
  }

  /** Where the player waits in a practice game while their team bats: the home dugout's spot, in field space. */
  setBench(bench: { at: THREE.Vector3; heading: number }) {
    this.game.bench = bench;
  }

  private nearestRack(world: THREE.Vector3): number {
    let best = 0;
    let bestDistance = Infinity;
    this.racks.forEach((rack, index) => {
      const distance = toWorld(rack.at, new THREE.Vector3()).distanceToSquared(world);
      if (distance < bestDistance) {
        best = index;
        bestDistance = distance;
      }
    });
    return best;
  }

  private standIn(bat: THREE.Object3D, rack: BatRack) {
    toWorld(rack.at, bat.position);
    bat.rotation.set(RACK_LEAN, rack.heading, 0, 'YXZ');
  }

  /** The spare in every rack shows, except in the rack the loose bat belongs to. */
  private showSpares() {
    this.spares.forEach((spare, index) => (spare.visible = index !== this.rack));
  }

  /** The rack within reach of a field-space point, if any. */
  private rackNear(at: THREE.Vector3, reach: number): number | null {
    const index = this.racks.findIndex((rack) => Math.hypot(at.x - rack.at.x, at.z - rack.at.z) < reach && Math.abs(at.y - rack.at.y) < 1);
    return index < 0 ? null : index;
  }

  batState(): BatState {
    const position = this.place === 'ground' ? this.dropped : toWorld(this.racks[this.rack]?.at ?? FIELD_RACK.at, new THREE.Vector3());
    return { place: this.place, x: position.x, y: position.y, z: position.z, heading: this.bat.rotation.y - Math.PI / 2 };
  }

  /** Puts the bat back where a save left it; a held bat goes back into the hand. */
  restoreBat(state: BatState, avatar: Avatar) {
    this.batAtPlate = false;
    if (state.place === 'ground') {
      this.place = 'ground';
      this.group.add(this.bat);
      this.dropped.set(state.x, state.y, state.z);
      this.layDown();
      this.bat.rotation.set(0, state.heading + Math.PI / 2, 0);
      this.showSpares();
    } else if (state.place === 'held') {
      this.place = 'held';
      this.attach(avatar.hand);
      this.showSpares();
    } else this.putOnRack(this.nearestRack(new THREE.Vector3(state.x, state.y, state.z)));
  }

  closeBoard() {
    this.boardOpen = false;
    this.screen = 'main';
  }

  update(dt: number, player: Player, avatar: Avatar, interact: boolean, moving: boolean, swinging: boolean): BallparkStep {
    const at = toField(player.position, this.local);
    const step: BallparkStep = { prompt: '', used: false, stance: null, body: null, view: null, cameraYaw: null, teleport: null };
    if (this.fielding.active && !this.practice.practicing && !this.economy.tickPractice(dt)) {
      this.fielding.stop();
      this.say('Practice time is up. Purchase more at the board');
    }
    if (this.pitching.active && !this.economy.tickPractice(dt)) {
      this.pitching.stop();
      this.say('Practice time is up. Purchase more at the board');
    }
    this.watchReps();
    if (this.game.active && !this.game.over && !this.game.seasonal && !this.economy.tickPractice(dt)) {
      this.game.end();
      this.say('Practice time is up, so the game ends here. Purchase more at the board');
    }
    const nearBoard = this.boardOpen || Math.hypot(at.x - BOARD.x, at.z - BOARD.z) < BOARD_REACH;
    const gamed = this.game.update(dt, avatar, at, interact && (this.game.drivesBody || !nearBoard), moving, swinging);
    if (this.game.drivesBody || gamed.used) return gamed;
    step.teleport = gamed.teleport;
    step.cameraYaw = gamed.cameraYaw;
    const pitched = this.pitching.update(dt, avatar, interact, moving, swinging);
    if (this.pitching.drivesBody) return pitched;
    const fielded = this.fielding.update(dt, avatar, interact, moving);
    if (this.fielding.drivesBody || fielded.used) return fielded;
    const inBox = at.x > BATTERS_BOX.x0 && at.x < BATTERS_BOX.x1 && at.z > BATTERS_BOX.z0 && at.z < BATTERS_BOX.z1;
    if (!inBox || this.practice.takeEnded()) this.mustLeaveBox = false;
    const batReady = this.holdingBat || (this.batAtPlate && this.practice.practicing);

    if (this.batting) {
      this.lockedFor += dt;
      if (!moving) this.walkReleased = true;
    }
    if (this.batting && moving && !this.walkLocked) {
      this.batting = false;
      this.mustLeaveBox = true;
    } else if (!this.batting && batReady && inBox && !this.mustLeaveBox && player.onGround && !this.practice.live) {
      this.stepIn(avatar);
    }

    if (this.practice.practicing && !this.economy.tickPractice(dt)) {
      this.practice.setActive(false);
      this.say('Practice time is up. Purchase more at the board');
    }
    const pose = this.practice.update(dt, this.batting, swinging, at, avatar);
    if (this.batting && this.practice.takeContact()) {
      this.batting = false;
      this.mustLeaveBox = true;
      this.dropAtPlate();
      step.cameraYaw = towardFirst(at);
    }
    if (this.batting) {
      step.stance = holdStance(avatar, this.bat, pose);
      step.prompt = `${STANCE_PROMPT}. Walk to step out`;
      return step;
    }
    avatar.batting(null);
    if (this.holdingBat) this.attach(avatar.hand);

    const toBoard = Math.hypot(at.x - BOARD.x, at.z - BOARD.z);
    if (this.boardOpen && (toBoard > BOARD_REACH + 1.5 || interact)) {
      this.closeBoard();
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

    const onField = at.z > BACKSTOP_Z && Math.hypot(at.x, at.z) < fenceReach(at.x, at.z);
    if (this.practice.practicing && (this.holdingBat || this.batAtPlate) && onField && this.rackNear(at, REACH + 0.6) === null) {
      const running = this.practice.runPrompt;
      step.prompt = running ? `E  Back to the box. ${running}` : 'E  Back to the box';
      if (interact) {
        this.practice.endPlay();
        this.stepIn(avatar);
        step.stance = holdStance(avatar, this.bat, pose);
        step.used = true;
      }
      return step;
    }

    if (this.holdingBat) {
      const nearGate = at.z < BACKSTOP_Z + 2.5 && at.x > ENTRANCE[0] - 1.5 && at.x < ENTRANCE[1] + 1.5;
      const nearRack = this.rackNear(at, REACH + 0.6);
      step.prompt = nearGate ? 'Set the bat down before you leave' : nearRack !== null ? 'E  Put the bat back' : 'E  Set the bat down';
      if (interact && !inBox) {
        if (nearRack !== null) this.putOnRack(nearRack);
        else this.putDown(player);
        step.used = true;
      }
      return step;
    }

    if (this.game.onHold) {
      step.prompt = 'E  Back to the game. End it at the board';
      if (interact) {
        this.game.resume();
        step.used = true;
      }
      return step;
    }

    if (gamed.prompt) {
      step.prompt = gamed.prompt;
      return step;
    }

    if (this.pitching.onHold) {
      step.prompt = 'E  Back to the mound. Stop at the board';
      if (interact) {
        this.pitching.resume();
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

    const dropped = this.place === 'ground' ? toField(this.dropped, new THREE.Vector3()) : null;
    const nearDropped = dropped !== null && Math.hypot(at.x - dropped.x, at.z - dropped.z) < REACH && Math.abs(at.y - dropped.y) < 1;
    const rack = nearDropped ? null : this.rackNear(at, REACH);
    if (nearDropped || rack !== null) {
      step.prompt = 'E  Pick up the bat';
      if (interact) {
        if (rack !== null) this.rack = rack;
        this.place = 'held';
        this.batAtPlate = false;
        this.showSpares();
        this.attach(avatar.hand);
        this.bat.position.set(0, 0, 0);
        this.bat.rotation.set(0, 0, 0);
        step.used = true;
      }
    }
    return step;
  }

  /** Into the stance with the bat, taking it up from the plate first if it was dropped there. */
  private stepIn(avatar: Avatar) {
    if (!this.holdingBat) {
      this.place = 'held';
      this.batAtPlate = false;
      this.showSpares();
      this.attach(avatar.hand);
    }
    this.batting = true;
    this.mustLeaveBox = false;
    this.closeBoard();
    this.lockedFor = 0;
    this.walkReleased = false;
    this.practice.centreAim();
    this.practice.stepIn();
  }

  /** The batter drops the bat beside the plate to run the ball out. */
  private dropAtPlate() {
    this.place = 'ground';
    this.batAtPlate = true;
    this.showSpares();
    this.group.add(this.bat);
    toWorld(BAT_AT_PLATE, this.dropped);
    this.layDown();
    this.bat.rotation.set(0, BAT_AT_PLATE_HEADING, 0);
  }

  private attach(parent: THREE.Object3D) {
    if (this.bat.parent === parent) return;
    parent.add(this.bat);
    this.bat.position.set(0, 0, 0);
    this.bat.rotation.set(0, 0, 0);
  }

  private putOnRack(index = this.rack) {
    this.place = 'rack';
    this.batAtPlate = false;
    this.rack = index;
    this.group.add(this.bat);
    const rack = this.racks[index] ?? FIELD_RACK;
    this.standIn(this.bat, rack);
    this.showSpares();
  }

  private putDown(player: Player) {
    this.place = 'ground';
    this.batAtPlate = false;
    this.showSpares();
    this.group.add(this.bat);
    this.dropped.copy(player.position).add(new THREE.Vector3(Math.sin(player.heading) * 0.6, 0, Math.cos(player.heading) * 0.6));
    this.layDown();
    this.bat.rotation.set(0, player.heading + Math.PI / 2, 0);
  }
}

