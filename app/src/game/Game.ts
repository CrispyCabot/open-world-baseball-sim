import {
  DEFAULT_APPEARANCE,
  DEFAULT_PLAYER_STATS,
  MAX_STAT,
  MIN_STAT,
  PROPERTY_PRICES,
  SCOUTING,
  SNAPSHOT_VERSION,
  SPECIAL_CARS,
  STATS,
  STAT_NAMES,
  STORE_KIND_NAMES,
  appearanceSchema,
  barberPrice,
  formatMoney,
  type Appearance,
  type CarLook,
  type GameKind,
  type GameModeRules,
  type PlayerStats,
  type ScoutedGame,
  type Snapshot,
  type SpecialCar,
  type StadiumTier,
  type Stat,
} from '@owbs/shared';
import * as THREE from 'three';
import { audio } from './audio/audio.js';
import { Avatar } from './Avatar.js';
import { Ballpark } from './ballpark/Ballpark.js';
import type { BallparkHud } from './ballpark/BallparkHud.js';
import { BallparkManagement } from './ballpark/management/BallparkManagement.js';
import { TIER_LOOKS } from './ballpark/management/tiers.js';
import type { ConcessionAction } from './ballpark/concessions/ConcessionAction.js';
import { ConcessionStands } from './ballpark/concessions/ConcessionStands.js';
import type { ConcessionView } from './ballpark/concessions/ConcessionView.js';
import { Crowd } from './ballpark/crowd/Crowd.js';
import type { ManagementAction } from './ballpark/management/ManagementAction.js';
import type { ManagementView } from './ballpark/management/ManagementView.js';
import type { PlotSale } from './ballpark/management/PlotSale.js';
import { CameraRig } from './CameraRig.js';
import { CityAmbience } from './city/CityAmbience.js';
import { CityHost } from './CityHost.js';
import { ColliderGrid } from './ColliderGrid.js';
import { Crashes, HULK_FIRE } from './crash/Crashes.js';
import { Crime } from './crime/Crime.js';
import type { CrimeAction } from './crime/CrimeAction.js';
import { disposeTree } from './dispose.js';
import { PlayerFielder } from './ballpark/fielding/PlayerFielder.js';
import { Economy } from './Economy.js';
import type { GameOptions } from './GameOptions.js';
import type { GameStatus } from './GameStatus.js';
import { Input } from './Input.js';
import { BALLPARK_LOT, CURB_HEIGHT, PARK_BLOCK, PLAZA_BLOCK, blockCenter } from './layout.js';
import { RAMP } from './garages/layout.js';
import type { CityLayout } from './CityLayout.js';
import { Minimap } from './Minimap.js';
import type { Destination } from './navigation/Destination.js';
import { Navigation } from './navigation/Navigation.js';
import { RouteGuide } from './navigation/RouteGuide.js';
import { type ControlContext, leapsIn } from './onFoot/ControlContext.js';
import { Footfalls } from './onFoot/Footfalls.js';
import { surfaceAt } from './onFoot/surface.js';
import { Player } from './Player.js';
import { Races, raceStarterSpots } from './races/Races.js';
import { Ride } from './Ride.js';
import { Daylight } from './Daylight.js';
import { DAYBREAK, GAME_SECONDS_PER_SECOND, GameClock, NIGHTFALL, START_TIME } from './time/GameClock.js';
import { RoadGraph } from './streets/RoadGraph.js';
import type { TowTarget } from './streets/TowTarget.js';
import { TowTrucks } from './streets/TowTrucks.js';
import { TOW_TUNING } from './streets/towTuning.js';
import { Traffic } from './Traffic.js';
import { Training } from './training/Training.js';
import type { TrainingHud } from './training/TrainingHud.js';
import type { Drive } from './vehicles/Drive.js';
import { SMOKE_AT } from './vehicles/damage.js';
import { Fleet } from './vehicles/Fleet.js';
import { Headlights } from './vehicles/Headlights.js';
import { rearReach } from './vehicles/kinds.js';
import { SkidMarks } from './vehicles/SkidMarks.js';
import { Downtown } from './stores/Downtown.js';
import type { PlaceOfInterest } from './stores/PlaceOfInterest.js';
import type { SaleListener } from './stores/SaleListener.js';
import { STORE_POI_KINDS } from './stores/storePoiKinds.js';
import { POI_KINDS } from './worldmap/poiKinds.js';
import type { TrainingSpot } from './training/TrainingSpot.js';
import type { StoreAction } from './stores/StoreAction.js';
import type { StoreView } from './stores/StoreView.js';
import type { Vehicle } from './vehicles/Vehicle.js';
import type { VehicleWorld } from './vehicles/VehicleWorld.js';
import { VehicleSounds } from './vehicles/VehicleSounds.js';
import type { PointOfInterest } from './worldmap/PointOfInterest.js';
import type { WorldMapState } from './worldmap/WorldMapState.js';
import { BOARD, HOME } from './ballpark/field.js';
import { Team } from './team/Team.js';
import type { GamePosition } from './practiceGame/GamePosition.js';
import { Schedule } from './schedule/Schedule.js';
import type { ScheduleView } from './schedule/ScheduleView.js';
import { scoutedSetup } from './schedule/scoutedSetup.js';
import { ScoutNpc } from './schedule/ScoutNpc.js';
import type { ScoutOfferView } from './schedule/ScoutOfferView.js';
import { Scouting } from './schedule/Scouting.js';

const EXIT_SPEED = 4;
/** Milliseconds a frame the season's simulated games may take: a sliver while playing, more behind a menu. */
const PLAYING_SIM_MS = 2.5;
const PAUSED_SIM_MS = 10;
const MAP_RANGE = 70;
const DRIVING_MAP_RANGE = 110;
const THROWN_SPEED = 11;
const THROWN_LIFT = 5.5;
/** Above this, on foot, the player is up a garage or on a roof, out of reach of cars in the street below. */
const STREET_LEVEL = 1.6;
const FOV = 62;
const BOOST_FOV = 11;
const CRIME_ACTIONS: readonly string[] = ['sellLoot', 'sellAllLoot', 'buyGun', 'callFixer', 'payBail'] satisfies readonly CrimeAction['kind'][];

/** Three decimals is plenty for a save and keeps it small. */
function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export class Game extends CityHost {
  readonly input: Input;
  /** Game time of day. The time accelerator speeds only this, never physics or practice timers. */
  readonly clock = new GameClock();
  onPrompt: (text: string) => void = () => {};
  onBallpark: (hud: BallparkHud) => void = () => {};
  onStatus: (status: GameStatus) => void = () => {};
  private readonly saleListeners: SaleListener[] = [];
  onTraining: (hud: TrainingHud) => void = () => {};
  /** A store, elevator, car or repair screen wants to open. */
  onStore: () => void = () => {};
  /** A ballpark concession stand's screen wants to open. */
  onConcession: () => void = () => {};
  /** A scout has walked up with an offer, so the offer screen wants to open. */
  onScout: () => void = () => {};
  onArrive: (destination: Destination) => void = () => {};
  /** Routes to one destination at a time; anything can set one, and onArrive tells whoever set it. */
  readonly navigation = new Navigation();
  /** While paused the world stands still and only redraws. */
  paused = true;
  private garageOrbit = 0.8;
  readonly economy = new Economy();
  private readonly stats = { homeRuns: 0, longestHomeRunFeet: 0 };
  /** The player's Strength, Contact and Speed, shared by reference with everything that reads them. */
  private readonly playerStats: PlayerStats = { ...DEFAULT_PLAYER_STATS };
  private appearance: Appearance = { ...DEFAULT_APPEARANCE };
  /** The ballpark's stations and those of a loaded city gym or batting cages, rebuilt only when either changes. */
  private cityStations: readonly TrainingSpot[] = [];
  private parkStations: readonly TrainingSpot[] = [];
  private readonly training = new Training(this.playerStats, (stat, value) => this.setStat(stat, value));
  private trainingHud = '';
  private playSeconds = 0;
  private lastHomeRun = 0;
  private status = '';
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 900);
  private readonly rig = new CameraRig(this.camera);
  private readonly fleet = new Fleet(this.city.design.fleetSeed, this.city.garages.bays);
  private readonly traffic = new Traffic(this.fleet);
  private readonly tows = new TowTrucks(new RoadGraph());
  private claimCheck = 0;
  private readonly ballpark = new Ballpark(this.economy);
  private readonly grid = new ColliderGrid([...this.city.colliders, ...this.city.garages.colliders, ...this.ballpark.colliders]);
  private readonly minimap = new Minimap(this.city.colliders, this.city.garages.outlines);
  private readonly schedule = new Schedule(this.clock, () => this.stadium.lit);
  private readonly scoutNpc = new ScoutNpc(this.grid);
  private readonly scouting = new Scouting(this.schedule, this.playerStats, this.scoutNpc, () => this.clock.elapsed);
  /** The season game whose Play or Simulate screen came up as the player walked onto the field, so it comes up once a visit. */
  private promptedSlot: number | null = null;
  private readonly team: Team = new Team(this.economy, () => this.stadium.currentTier, (text) => this.ballpark.announce(text), this.schedule);
  private readonly stadium = new BallparkManagement(this.economy, this.ballpark, this.city, this.fleet, this.grid, this.minimap, () => this.careerRows(), (tier) => this.team.hasChampionship(tier));
  private readonly crowd = new Crowd();
  private readonly concessions = new ConcessionStands(this.economy);
  private readonly downtown = new Downtown(this.city, this.grid, this.economy, this.fleet, (text) => this.ballpark.announce(text), this.navigation);
  private readonly ambience = new CityAmbience(this.downtown.ovenSpot);
  private readonly footfalls = new Footfalls();
  /** The hair and facial hair last shown at the barber's mirror, so only a new cut buzzes the clippers. */
  private shownCut: string | null = null;
  private readonly crime = new Crime(
    this.downtown.registry,
    this.economy,
    this.grid,
    (text) => this.ballpark.announce(text),
    (x, z, reach) => this.nearbyColliders(x, z, reach),
    () => this.everyone,
    this.city,
    () => this.downtown.homes.ownsAny,
  );
  private readonly races = new Races(raceStarterSpots(this.downtown.registry.all, this.crime.landmarks()), this.economy, (text) => this.ballpark.announce(text), this.navigation);
  private readonly raceIcons = this.races.points();
  private readonly guide = new RouteGuide();
  /** True while the prompt offers something to steal, for the touch Steal button. */
  private canSteal = false;
  private gunReady = false;
  private roadsRevision = -1;
  /** True while the full-screen city map covers the world, which is then not drawn at all. */
  private mapOpen = false;
  private readonly skids = new SkidMarks();
  private readonly crashes = new Crashes(this.grid, (vehicle) => this.fleet.wake(vehicle));
  private readonly everyone: Vehicle[] = [];
  /** Every vehicle outside traffic that can be in the road this frame, for traffic to keep clear of. */
  private readonly roadUsers: Vehicle[] = [];
  private readonly control: Drive = { throttle: 0, steer: 0, handbrake: false, boost: false };
  private ballparkHud = '';
  private driving: Vehicle | null = null;
  private prompt = '';
  private context: ControlContext = 'menu';
  private readonly world: VehicleWorld = {
    ground: (x, z, y) => this.groundAt(x, z, y),
  };
  private readonly avatar = new Avatar();
  private readonly player: Player;
  private readonly ride = new Ride();
  private readonly daylight = new Daylight(this.city, this.crashes);
  private readonly headlights = new Headlights();
  private readonly vehicleSounds = new VehicleSounds();
  private readonly shelterAt = new THREE.Vector3();
  private readonly towAt = new THREE.Vector3();
  private readonly resizeObserver: ResizeObserver;
  private readonly frameClock = new THREE.Clock();
  private frame = 0;
  private fovKick = 0;
  private readonly buffer = new THREE.Vector2();
  private readonly wish = new THREE.Vector2();
  private readonly facing = new THREE.Vector3();
  /** Where the player walks by themselves this frame, up to a pizza customer's door. */
  private autoWalk: THREE.Vector3 | null = null;

  constructor(
    private readonly container: HTMLElement,
    options: GameOptions,
  ) {
    super(options);
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);
    this.input = new Input(this.renderer.domElement);
    this.input.setControls(options.controls);
    this.input.setEnabled(false);
    this.ballpark.setPlayerFielder(new PlayerFielder(this.input, this.rig));
    this.ballpark.setTeam(this.team);
    this.ballpark.setPlayerStats(this.playerStats);
    this.ballpark.setObstacles((point) => this.grid.near(point.x, point.z, 0.5).some((box) => box.containsPoint(point)));
    this.input.onToggleNight = () => this.setNight(!this.night);
    this.crashes.onExplosion = (vehicle, x, z, radius) => this.blast(vehicle, x, z, radius);
    this.downtown.onOpen = () => this.onStore();
    this.crime.onOpen = () => this.onStore();
    this.crime.onPins = () => this.refreshPins();
    this.downtown.onShoplift = (item) => this.crime.shoplift(item);
    this.downtown.onCarTheft = (vehicle, value) => this.crime.stealCar(vehicle, value);
    this.fleet.blockers = () => [...this.crime.vehicles(), ...this.races.vehicles(), ...this.traffic.vehicles, ...this.tows.vehicles, ...this.downtown.trucks.vehicles];
    this.fleet.onGone = (vehicle) => this.crime.forget(vehicle);
    this.crime.onSoldParked = (vehicle) => this.fleet.retire(vehicle);
    this.downtown.usePhone = () => this.crime.openPhone();
    this.stadium.occupants = (plot) => this.downtown.ownedOn(plot);
    this.stadium.onGrow = (plots) => {
      this.downtown.clearPlots(plots);
      this.refreshPins();
    };
    this.clock.listen((gameDt, clock) => {
      this.downtown.trade(gameDt / GAME_SECONDS_PER_SECOND, clock.day);
      this.concessions.trade(gameDt / GAME_SECONDS_PER_SECOND, clock.day);
    });
    this.downtown.ledger.onSale = (sale) => {
      for (const listener of this.saleListeners) listener(sale);
    };
    this.concessions.onSale = this.downtown.ledger.onSale;
    this.concessions.onOpen = () => this.onConcession();
    this.concessions.onVendors = (vendors) => this.crowd.setVendors(vendors);
    this.stadium.onRebuild = (tier) => this.placeConcessions(tier);
    this.placeConcessions('sandlot');
    this.downtown.canSleep = () => this.clock.automatic;
    this.downtown.sleep = () => this.setNight(false);
    this.training.pay = (amount) => this.economy.spend(amount);
    this.training.onSet = (station, score) =>
      this.scouting.rep({ drill: station, quality: score, weight: SCOUTING.setWeight }, this.player.position, !this.downtown.indoors(this.player.position));
    this.ballpark.onRep = (rep) => this.scouting.rep(rep, this.player.position);
    this.scouting.onOffer = () => this.onScout();
    this.schedule.seasonLabel = (slot) => this.team.label(slot);
    this.refreshPins();
    this.navigation.onArrive((destination) => {
      audio.play('city.map.arrive');
      this.onArrive(destination);
    });

    this.player = new Player(this.city.spawn);
    this.player.surface = (x, z, limit) => this.city.garages.surface(x, z, limit);
    this.player.heading = 0;
    this.rig.yaw = Math.PI;
    const { daylight } = this;
    this.scene.fog = daylight.fog;
    daylight.sun.castShadow = true;
    daylight.sun.shadow.mapSize.set(2048, 2048);
    daylight.sun.shadow.bias = -0.0004;
    daylight.sun.shadow.normalBias = 0.03;
    Object.assign(daylight.sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 });
    this.scene.add(daylight.sky, daylight.hemisphere, daylight.sun, daylight.sun.target, this.city.group, this.ballpark.group, this.fleet.group, this.traffic.group, this.tows.group, this.skids.mesh, this.headlights.group, this.crashes.group, this.avatar.root, this.stadium.group, this.training.group, this.guide.group, this.downtown.group, this.crowd.group, this.concessions.group, this.crime.group, this.races.group, this.scoutNpc.group);
    this.avatar.root.add(this.downtown.pizzaBox);
    this.avatar.hand.add(this.crime.gun.model);
    this.economy.begin(options.snapshot?.mode ?? options.mode);
    if (options.snapshot) this.restore(options.snapshot);
    const starter = this.downtown.giveStarter();
    if (starter) this.ballpark.announce(`Your own car, the ${starter.spec.name}, is parked across the street. Any other parked car you take is stolen`);
    this.downtown.placeSpecialCars();
    this.downtown.clearDriveways();
    for (const garage of this.city.garages.list) this.fleet.clearArea(garage.area(RAMP.s0 - 2, RAMP.s1 + 2, -7, -0.05));
    this.applyTime();
    this.economy.onChange = (delta) => audio.play(delta > 0 ? 'ui.earn' : 'ui.purchase');

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  start() {
    this.frameClock.start();
    const tick = () => {
      this.frame = requestAnimationFrame(tick);
      this.step(Math.min(this.frameClock.getDelta(), 0.05));
    };
    tick();
  }

  /** Puts the crowd and the concession stands in the stands of the tier just built. */
  private placeConcessions(tier: StadiumTier) {
    const look = TIER_LOOKS[tier];
    this.concessions.setTier(tier);
    this.crowd.setTier(look.pieces, look.palette);
  }

  /**
   * Says a game is on at the ballpark, or over with null, for one source such as 'practice' or a season game: the stands
   * fill to that kind of game's attendance at the team's momentum, and a season or playoff crowd buys from the
   * concession stands. Sources stack; the fullest wins.
   */
  setGameOn(source: string, kind: GameKind | null) {
    this.crowd.setGame(source, kind);
  }

  /** Makes the crowd cheer, 1 for a run, less for a hit; the practice game's own hits and runs cheer by themselves. */
  cheer(strength = 1) {
    this.crowd.cheer(strength);
  }

  /** What the concession stand screen shows, or null when none is open. */
  concessionView(): ConcessionView | null {
    return this.concessions.view();
  }

  /** Acts on the concession stand screen; returns what to tell the player. */
  concessionAct(action: ConcessionAction): string {
    return this.concessions.act(action);
  }

  closeConcession() {
    this.concessions.close();
  }

  /** Every sale an owned store makes on its own, for the HUD's sale feed. */
  readonly listenSales = (listener: SaleListener): (() => void) => {
    this.saleListeners.push(listener);
    return () => {
      const index = this.saleListeners.indexOf(listener);
      if (index >= 0) this.saleListeners.splice(index, 1);
    };
  };

  setPaused(paused: boolean) {
    this.paused = paused;
    this.input.setEnabled(!paused);
    audio.setWorldPaused(paused);
  }

  /** The whole game as it stands, for saving. The minimap's visibility lives on the page, so it is passed in. */
  snapshot(minimap: boolean): Snapshot {
    const { player, rig, fleet, economy, driving } = this;
    const team = this.team.state();
    const back = this.races.running ? this.races.returnPose : null;
    return {
      version: SNAPSHOT_VERSION,
      mode: economy.mode,
      citySeed: this.city.design.seed,
      money: economy.money,
      owned: [...economy.owned],
      specialCars: [...economy.cars],
      practiceSecondsLeft: economy.practiceSecondsLeft,
      practicing: this.ballpark.practicing,
      drill: this.ballpark.drill,
      player: back ? { x: back.x, y: CURB_HEIGHT, z: back.z, heading: back.heading } : { x: player.position.x, y: player.position.y, z: player.position.z, heading: player.heading },
      camera: { yaw: rig.yaw, pitch: rig.pitch, distance: rig.zoomDistance },
      driving: driving && fleet.idOf(driving) >= 0 ? fleet.idOf(driving) : null,
      vehicles: fleet.saved().map((vehicle) => ({
        id: fleet.idOf(vehicle),
        x: vehicle.x,
        y: vehicle.y,
        z: vehicle.z,
        heading: vehicle.heading,
        damage: Math.round(vehicle.damage * 10) / 10,
        wrecked: vehicle.wrecked,
        stolen: this.crime.isStolen(vehicle),
        dents: vehicle.dents.map((dent) => ({
          trailer: dent.trailer,
          x: round(dent.x),
          y: round(dent.y),
          z: round(dent.z),
          dx: round(dent.dx),
          dz: round(dent.dz),
          depth: round(dent.depth),
          radius: round(dent.radius),
        })),
      })),
      bat: this.ballpark.batState(),
      difficulty: this.ballpark.difficulty,
      groundBallDifficulty: this.ballpark.groundBallDifficulty,
      flyBallDifficulty: this.ballpark.flyBallDifficulty,
      pitchingDifficulty: this.ballpark.pitchingDifficulty,
      throwMode: this.ballpark.throwMode,
      night: this.night,
      clock: this.clock.state(),
      minimap,
      stats: { ...this.stats },
      playerStats: { ...this.playerStats },
      stadium: this.stadium.state(),
      stores: this.downtown.state(),
      homes: this.downtown.homesState(),
      concessions: this.concessions.state(),
      appearance: { ...this.appearance },
      crime: this.crime.state(),
      thieving: this.crime.thieving.state(),
      playSeconds: this.playSeconds,
      schedule: this.schedule.state(),
      ...(team ? { team } : {}),
    };
  }

  private restore(snapshot: Snapshot) {
    const { economy, fleet } = this;
    economy.money = snapshot.money;
    for (const property of snapshot.owned) economy.owned.add(property);
    for (const car of snapshot.specialCars) economy.cars.add(car);
    economy.practiceSecondsLeft = snapshot.practiceSecondsLeft;
    Object.assign(this.stats, snapshot.stats);
    for (const [stat, value] of Object.entries(snapshot.playerStats) as [Stat, number][]) this.setStat(stat, value);
    this.playSeconds = snapshot.playSeconds;
    this.downtown.restore(snapshot.stores);
    this.appearance = { ...snapshot.appearance };
    this.avatar.setAppearance(this.appearance);
    for (const pose of snapshot.vehicles) {
      const vehicle = fleet.byId(pose.id);
      if (!vehicle) continue;
      fleet.wake(vehicle);
      vehicle.setPose(pose.x, pose.z, pose.heading, pose.y);
      vehicle.restoreDamage(pose.damage, pose.wrecked, pose.dents);
    }
    this.downtown.restoreHomes(snapshot.homes);
    this.refreshPins();
    const { player } = snapshot;
    this.player.placeAt(new THREE.Vector3(player.x, player.y, player.z), player.heading);
    this.crime.restore(snapshot.crime);
    this.crime.thieving.restore(snapshot.thieving);
    for (const pose of snapshot.vehicles) {
      const vehicle = pose.stolen ? fleet.byId(pose.id) : undefined;
      if (vehicle && !this.ownCar(vehicle)) this.crime.markTaken(vehicle);
    }
    const cell = this.crime.jail ? this.crime.cell() : null;
    if (cell) this.player.placeAt(cell, this.crime.cellHeading);
    this.rig.yaw = snapshot.camera.yaw;
    this.rig.pitch = snapshot.camera.pitch;
    this.rig.zoomDistance = snapshot.camera.distance;
    const driven = snapshot.driving === null || cell ? undefined : fleet.byId(snapshot.driving);
    if (driven && !driven.wrecked && !this.lockedCar(driven)) this.enter(driven);
    this.ballpark.restoreBat(snapshot.bat, this.avatar);
    this.ballpark.difficulty = snapshot.difficulty;
    this.ballpark.groundBallDifficulty = snapshot.groundBallDifficulty;
    this.ballpark.flyBallDifficulty = snapshot.flyBallDifficulty;
    this.ballpark.pitchingDifficulty = snapshot.pitchingDifficulty;
    this.ballpark.throwMode = snapshot.throwMode;
    this.concessions.restore(snapshot.concessions);
    this.stadium.restore(snapshot.stadium);
    this.team.restore(snapshot.team, economy.owns('ballpark'));
    if (snapshot.practicing) this.ballpark.resumePractice(snapshot.drill);
    if (snapshot.clock) this.clock.restore(snapshot.clock);
    else this.clock.secondsOfDay = snapshot.night ? NIGHTFALL : START_TIME;
    if (!this.rules.canStopClock) this.clock.automatic = true;
    this.schedule.restore(snapshot.schedule);
  }

  get night(): boolean {
    return this.daylight.night;
  }

  /** The Day and Night toggle: jumps to just after sunrise or to nightfall, and the cycle runs on from there. */
  setNight(night: boolean) {
    this.clock.jumpTo(night ? NIGHTFALL : DAYBREAK);
    this.applyTime();
  }

  /** The driven vehicle's headlights, and the rooms' light in place of the sky while the player is inside. */
  private lightUp(dt: number) {
    const toggle = this.input.takeHeadlights();
    const { daylight, driving } = this;
    if (toggle) {
      this.headlights.toggle();
      if (driving) audio.play('vehicles.lights');
    }
    this.headlights.update(dt, daylight.night, daylight.darkness);
    const at = driving ? this.shelterAt.set(driving.x, driving.y + 1, driving.z) : this.player.position;
    daylight.shelter(this.downtown.indoors(at) || this.stadium.sheltered(at), dt);
  }

  /** Footsteps and the city's background, from where the player is and what they are doing. */
  private listen(dt: number, gameOn: boolean) {
    const { driving, player } = this;
    const { position } = player;
    const at = driving ? this.shelterAt.set(driving.x, driving.y + 1, driving.z) : position;
    const doorway = this.downtown.doorway(at) ?? (this.stadium.sheltered(at) ? 'ballpark' : null);
    const walking = !driving && !this.crime.frozen && this.avatar.root.visible;
    this.footfalls.update(dt, player, this.avatar.footfalls, this.avatar.pace, surfaceAt(position.x, position.z, position.y, doorway !== null), walking);
    this.ambience.update(dt, { x: at.x, z: at.z, darkness: this.daylight.darkness, doorway, driving: !!driving, gameOn, stands: this.stadium.currentTier !== 'sandlot' });
  }

  /** Lights the world for the clock's time; the auto lights upgrade follows dusk and dawn from here. */
  private applyTime() {
    this.daylight.update(this.clock.secondsOfDay, this.player.position, this.camera.position);
    this.stadium.setDark(this.daylight.night);
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    audio.stopLoops();
    audio.setWorldPaused(true);
    this.resizeObserver.disconnect();
    this.input.dispose();
    disposeTree(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private resize() {
    const { clientWidth, clientHeight } = this.container;
    this.renderer.setSize(clientWidth, clientHeight);
    this.camera.aspect = clientWidth / Math.max(1, clientHeight);
    this.camera.updateProjectionMatrix();
    this.crashes.resize(this.renderer.getDrawingBufferSize(this.buffer).y, this.camera.fov);
  }

  /** Widens the view while boosting, so the speed reads even on a straight road. */
  private kickFov(dt: number) {
    this.fovKick += ((this.driving?.boostGlow ?? 0) - this.fovKick) * Math.min(1, dt * 4);
    const fov = this.rig.fov(FOV + BOOST_FOV * this.fovKick);
    if (Math.abs(fov - this.camera.fov) < 0.02) return;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    this.crashes.resize(this.renderer.getDrawingBufferSize(this.buffer).y, fov);
  }

  /** The open map is a menu: nothing in the world takes input, and the world is not drawn under it. */
  setMapOpen(open: boolean) {
    this.mapOpen = open;
  }

  /** The city as the maps draw it. */
  mapLayout(): CityLayout {
    this.syncRoads();
    return this.minimap.layout;
  }

  /** Where everything is for the full-screen map. */
  mapState(): WorldMapState {
    const driving = this.driving;
    const { navigation } = this;
    return {
      player: {
        x: driving ? driving.x : this.player.position.x,
        z: driving ? driving.z : this.player.position.z,
        heading: driving ? driving.heading : this.player.heading,
      },
      vehicle: driving ? driving.rects.map((rect) => ({ ...rect })) : null,
      points: this.mapPoints(),
      destination: navigation.destination,
      route: navigation.route ? navigation.progress : null,
      remaining: navigation.remaining(),
    };
  }

  /** Sets the player's own waypoint, replacing any destination. */
  setWaypoint(x: number, z: number, label = 'Waypoint') {
    this.syncRoads();
    this.navigation.setDestination({ x, z, label, source: 'waypoint' });
    audio.play('city.map.pin');
  }

  clearWaypoint() {
    if (this.navigation.destination) audio.play('city.map.unpin');
    this.navigation.clear();
  }

  private mapPoints(): PointOfInterest[] {
    const owned = this.economy.owns('ballpark');
    const { x0, x1, z0, z1 } = BALLPARK_LOT;
    return [
      { id: 'park', kind: 'park', label: 'Park', x: blockCenter(PARK_BLOCK.i), z: blockCenter(PARK_BLOCK.j) },
      { id: 'plaza', kind: 'plaza', label: 'Plaza', x: blockCenter(PLAZA_BLOCK.i), z: blockCenter(PLAZA_BLOCK.j) },
      {
        id: 'ballpark',
        kind: 'ballpark',
        label: 'Ballpark',
        detail: owned ? 'Owned' : `For sale, ${formatMoney(PROPERTY_PRICES.ballpark)}`,
        x: (x0 + x1) / 2,
        z: (z0 + z1) / 2,
        owned,
      },
      { id: 'board', kind: 'board', label: 'Ballpark board', detail: 'Practice and management', x: HOME.x + BOARD.x, z: HOME.z + BOARD.z },
      ...this.stadium.mapPoints(),
      ...this.concessions.mapPoints(),
      ...this.downtown.homePoints(),
      ...this.crime.points(),
      ...this.races.points(),
      ...this.tows.mapPoints(),
      ...this.city.garages.list.map((garage) => ({
        id: `garage:${garage.site.i},${garage.site.j}`,
        kind: 'parkingGarage' as const,
        label: 'Parking garage',
        detail: `${garage.decks + 1} levels, jump on the roof`,
        x: garage.entrance.x,
        z: garage.entrance.z,
      })),
      ...this.downtown.places().map((place) => ({
        id: `store:${place.id}`,
        kind: STORE_POI_KINDS[place.kind],
        label: place.name,
        detail: `${STORE_KIND_NAMES[place.kind]}, ${place.building}, ${place.floor === 0 ? 'ground floor' : `floor ${place.floor + 1}`}${place.owned ? '. Yours' : ''}`,
        x: place.x,
        z: place.z,
        owned: place.owned,
        floor: place.floor,
      })),
    ];
  }

  /** Closes the roads the ballpark has grown over whenever the city map is redrawn. */
  private syncRoads() {
    const layout = this.minimap.layout;
    if (layout.revision === this.roadsRevision) return;
    this.roadsRevision = layout.revision;
    this.navigation.setBlocked(layout.lots);
    this.crime.setBlocked(layout.lots);
    this.races.setBlocked(layout.lots);
  }

  private refreshPins() {
    const garages = this.city.garages.list.map(({ entrance }) => ({ x: entrance.x, z: entrance.z, color: POI_KINDS.parkingGarage.colour }));
    this.minimap.pins = [...this.downtown.pins(), ...this.crime.pins(), ...garages];
  }

  /** Where to draw the minimap, or null while it is hidden. */
  setMinimap(canvas: HTMLCanvasElement | null) {
    this.minimap.attach(canvas);
  }

  /** Picks an option on the ballpark board, for touch screens and clicks. */
  chooseBoard(option: number) {
    this.ballpark.choose(option);
  }

  /** Picks a pitch on the mound by its number, for the touch picker. */
  pickPitch(key: number) {
    this.ballpark.choose(key);
  }

  /** What the ballpark management screen shows. */
  management(): ManagementView {
    return { ...this.stadium.view(), team: this.team.view() };
  }

  /** Makes a purchase from the management screen; returns what to tell the player. */
  manage(action: ManagementAction): string {
    return action.kind === 'team' ? this.team.act(action.action) : this.stadium.act(action);
  }

  /**
   * On foot on the field: a scouted game that is due starts, a season game queued from the Team screen starts, and a
   * season game that is due brings up the Team screen once a visit to play or simulate it.
   */
  private startScheduledGame() {
    if (this.driving || this.training.active || this.ballpark.gameOn || this.crime.jail) return;
    if (!this.ballpark.inPark(this.player.position)) {
      this.promptedSlot = null;
      return;
    }
    const scouted = this.schedule.scouted;
    if (scouted && this.schedule.isOpen(scouted)) {
      this.playScouted(scouted);
      return;
    }
    const position = this.team.queued;
    if (position) {
      this.ballpark.playSeasonGame(position);
      return;
    }
    const slot = this.team.bookedSlot;
    if (slot && this.schedule.isOpen(slot) && this.promptedSlot !== slot.id) {
      this.promptedSlot = slot.id;
      this.ballpark.openManagement('team', false);
    }
  }

  /** Plays a scouted game for the scout's team; it pays only once played to the end. */
  private playScouted(game: ScoutedGame) {
    const setup = scoutedSetup(game, (score) => {
      this.schedule.remove(game.id);
      this.schedule.settle();
      if (!score.over) {
        this.ballpark.announce(`You left the ${game.team.name} game before the end: no pay`);
        return;
      }
      this.economy.money += game.pay;
      this.ballpark.announce(`The ${game.team.name} pay you ${formatMoney(game.pay)} for the game`);
    });
    this.ballpark.playScheduled(game.position, setup, this.ballpark.practiceEntire);
  }

  /** Walks a scout up, misses games left unplayed too long, and starts the game due on the field. */
  private stepSchedule(dt: number) {
    const gameOn = this.ballpark.gameOn;
    this.scouting.update(dt, this.player.position, !this.driving && !this.crime.jail && !gameOn);
    for (const game of this.schedule.takeMissed(gameOn)) {
      if (game.kind === 'scouted') this.ballpark.announce(`You missed the ${game.team.name} game, so it pays nothing`);
      else this.team.missed(game);
    }
    this.startScheduledGame();
  }

  /** The Schedule tab: every booked game and the reminder line. */
  scheduleView(): ScheduleView {
    return this.schedule.view(this.ballpark.gameOn && this.ballpark.scheduledKind !== null);
  }

  /** The scout's offer on screen, or null when none is asking. */
  scoutOffer(): ScoutOfferView | null {
    return this.scouting.view(this.ballpark.practiceEntire);
  }

  /** Takes or turns down a scout's offer; returns what to tell the player. */
  answerScout(accept: boolean, position: GamePosition, entire: boolean): string {
    this.ballpark.practiceEntire = entire;
    const note = this.scouting.answer(accept, position);
    if (note) this.ballpark.announce(note);
    return note;
  }

  /** The ballpark plots still for sale, for the Sandbox tab. */
  plotSale(): PlotSale {
    return this.stadium.plotSale();
  }

  /** Buys every plot left from the Sandbox tab, without walking to each sale sign. */
  buyAllPlots(): string {
    return this.rules.sandboxSettings ? this.stadium.buyAllPlots() : 'Only in Sandbox';
  }

  /** The team's momentum for the Sandbox tab, or null before the ballpark brings a team. */
  momentum(): number | null {
    return this.team.owned ? Math.round(this.team.momentum) : null;
  }

  setMomentum(value: number): string {
    return this.rules.sandboxSettings ? this.team.setMomentum(value) : 'Only in Sandbox';
  }

  /** The player's stats as they stand, for the pause menu's Stats tab. */
  get rules(): Readonly<GameModeRules> {
    return this.economy.rules;
  }

  /** Sets a stat from the pause menu, which only a mode that allows editing stats permits. */
  editStat(stat: Stat, value: number): boolean {
    if (!this.rules.canEditStats) return false;
    this.setStat(stat, value);
    return true;
  }

  /** Starts or stops the automatic day and night cycle, which only a mode that can stop the clock permits. */
  setAutomaticTime(on: boolean): boolean {
    if (!this.rules.canStopClock) return false;
    this.clock.automatic = on;
    return true;
  }

  statValues(): PlayerStats {
    return { ...this.playerStats };
  }

  get thievingXp(): number {
    return this.crime.thieving.xp;
  }

  /** Sets the Thieving level from the Sandbox tab, at the start of that level's XP. */
  editThieving(level: number): boolean {
    if (!this.rules.canEditStats) return false;
    this.crime.thieving.setLevel(level);
    return true;
  }

  /** The player's career for the hall of fame board: home runs, the longest one and each stat. */
  private careerRows(): [string, string][] {
    return [
      ['Home runs', String(this.stats.homeRuns)],
      ['Longest home run', `${this.stats.longestHomeRunFeet} ft`],
      ...STATS.map((stat): [string, string] => [STAT_NAMES[stat], String(this.playerStats[stat])]),
    ];
  }

  /** Sets one stat, clamped to its scale, and refits whatever reads it. */
  setStat(stat: Stat, value: number) {
    this.playerStats[stat] = THREE.MathUtils.clamp(Math.round(value * 10) / 10, MIN_STAT, MAX_STAT);
    this.player.speed = this.playerStats.speed;
    this.ballpark.setPlayerStats(this.playerStats);
  }

  /** What the store screen shows, or null when nothing is open. */
  storeView(): StoreView | null {
    return this.crime.view() ?? this.downtown.view(this.driving);
  }

  /** Acts on the store screen; close is true when the screen should shut. */
  storeAct(action: StoreAction): { note: string; close: boolean } {
    if (CRIME_ACTIONS.includes(action.kind)) {
      const result = this.crime.act(action as CrimeAction, this.player.position);
      this.avatar.root.visible = !this.driving && !this.crime.jail;
      return result;
    }
    const result = this.downtown.act(action, this.driving);
    if (action.kind === 'buyHome' || action.kind === 'sellHome') this.refreshPins();
    return result;
  }

  closeStore() {
    this.crime.close();
    this.downtown.close();
    this.avatar.setAppearance(this.appearance);
    this.shownCut = null;
  }

  /** The player's look as saved, for the barber's editor to start from. */
  look(): Appearance {
    return { ...this.appearance };
  }

  /** Shows a look on the player's figure without paying for it; closing the store puts the saved look back. */
  previewLook(look: Appearance) {
    if (this.downtown.barberHeading() === null) return;
    const next = appearanceSchema.parse(look);
    const cut = `${next.hairStyle}:${next.facialHair}`;
    if (cut !== (this.shownCut ?? `${this.appearance.hairStyle}:${this.appearance.facialHair}`)) audio.play('city.barber.trim');
    this.shownCut = cut;
    this.avatar.setAppearance(next);
  }

  /** Pays the barber for everything that differs from the saved look and keeps it. */
  buyLook(look: Appearance): { note: string; close: boolean } {
    if (this.downtown.barberHeading() === null) return { note: 'Go to a barbershop for a new look', close: false };
    const next = appearanceSchema.parse(look);
    const price = barberPrice(this.appearance, next);
    if (price <= 0) return { note: 'Nothing has changed yet', close: false };
    if (!this.economy.spend(price)) return { note: `You need ${formatMoney(price)} for this look`, close: false };
    this.appearance = next;
    this.avatar.setAppearance(next);
    audio.play('city.barber.clippers');
    this.ballpark.announce(`New look for ${formatMoney(price)}`);
    return { note: '', close: true };
  }

  /** Shows a look on the car in the mechanic's bay without paying for it. */
  previewCar(look: CarLook) {
    this.downtown.previewCar(look);
  }

  buyCarLook(look: CarLook): { note: string; close: boolean } {
    return this.downtown.buyCarLook(look);
  }

  /** Every store front, for a map to list. */
  places(): PlaceOfInterest[] {
    return this.downtown.places();
  }

  closeBoard() {
    this.ballpark.closeBoard();
  }

  /** The one place that decides what the controls mean this frame; jump and dive follow from it. */
  private controlContext(): ControlContext {
    if (this.downtown.shopping || this.crime.shopping) return 'shop';
    if (this.paused || this.mapOpen) return 'menu';
    if (this.driving) return 'driving';
    if (this.autoWalk) return 'delivering';
    if (this.training.active) return 'training';
    const { position } = this.player;
    return this.ballpark.context ?? (this.downtown.indoors(position) || this.stadium.indoors(position) ? 'indoors' : 'onFoot');
  }

  private step(dt: number) {
    this.context = this.controlContext();
    this.input.setLeaps(leapsIn(this.context));
    this.team.ensure(this.economy.owns('ballpark'));
    this.team.update(this.paused ? PAUSED_SIM_MS : PLAYING_SIM_MS);
    if (this.paused) {
      this.barberCamera();
      this.garageCamera(dt);
      this.applyTime();
      if (!this.mapOpen) this.renderer.render(this.scene, this.camera);
      this.emitStatus();
      return;
    }
    this.playSeconds += dt;
    this.crowd.momentum = this.team.momentum;
    this.concessions.momentum = this.team.momentum;
    this.concessions.fans = this.crowd.attendance;
    this.concessions.selling = this.crowd.selling;
    this.clock.advance(dt);
    if (this.training.aiming) {
      const aim = this.input.takeAim();
      this.training.aim(aim.x, aim.y);
    } else if (this.ballpark.aiming) {
      const aim = this.input.takeAim();
      this.ballpark.aim(aim.x, aim.y);
    } else {
      const look = this.input.takeLook();
      this.rig.look(look.x, look.y, 0.0025);
    }
    const digit = this.input.takeDigit();
    if (digit !== null) this.ballpark.choose(digit);
    const zoom = this.input.takeZoom();
    if (!this.ballpark.aiming && !this.training.active) this.rig.zoom(zoom);
    const interact = this.input.takeInteract();
    const steal = this.input.takeSteal();
    const shot = this.input.takeShot();

    const city = this.downtown.trainingSpots;
    const park = this.stadium.training;
    if (city !== this.cityStations || park !== this.parkStations) {
      this.cityStations = city;
      this.parkStations = park;
      this.training.spots = [...city, ...park];
    }
    this.training.tick(dt);
    if (!this.driving) this.ride.hold();
    this.stepVehicles(dt);
    if (this.crime.frozen) this.stepHeld(dt, interact);
    else if (this.driving) this.stepDriving(dt, this.driving, interact);
    else this.stepWalking(dt, interact, steal, shot);
    this.stepCrime(dt);
    if (this.races.update(dt, this.driving, this.everyone)) this.leaveRace();
    this.races.animate(dt);
    this.stepSchedule(dt);
    this.crashes.update(dt, this.everyone, this.camera, this.daylight.fog);
    this.kickFov(dt);
    this.shakeCamera();

    const { position } = this.player;
    const traveller = this.driving ?? position;
    this.camera.getWorldDirection(this.facing);
    audio.setListener(traveller.x, traveller.z, this.facing.x, this.facing.z);
    const wanted = this.crime.status();
    this.vehicleSounds.update(dt, { driving: this.driving, control: this.control, x: traveller.x, z: traveller.z, everyone: this.everyone, sirens: wanted && wanted.state !== 'jail' ? this.crime.pilots() : [] });
    this.syncRoads();
    this.navigation.update(traveller.x, traveller.z, !!this.driving, dt);
    this.guide.update(this.navigation);
    this.lightUp(dt);
    this.applyTime();
    this.renderer.render(this.scene, this.camera);
    const driving = this.driving;
    this.minimap.search = this.crime.searchArea();
    this.minimap.icons = this.races.running ? [] : this.raceIcons;
    this.minimap.draw(
      driving ? driving.x : position.x,
      driving ? driving.z : position.z,
      this.rig.yaw,
      driving ? driving.heading : this.player.heading,
      driving ? DRIVING_MAP_RANGE : MAP_RANGE,
      this.everyone,
      driving,
      this.navigation.route ? this.navigation.progress : null,
    );
    this.minimap.officers = this.crime.officersOnFoot();
    this.minimap.tows = this.tows.markers();

    const hud = this.ballpark.hud();
    const key = JSON.stringify(hud);
    if (key !== this.ballparkHud) {
      this.ballparkHud = key;
      this.onBallpark(hud);
      this.stadium.showGame(hud.game);
      const kind = this.ballpark.scheduledKind;
      this.setGameOn('practice', hud.game && !kind ? 'practice' : null);
      this.setGameOn('season', hud.game && kind ? kind : null);
      this.crowd.follow(hud.game);
    }
    this.crowd.update(dt);
    this.listen(dt, !!hud.game || this.crowd.attendance > 0);
    if (hud.homeRunId !== this.lastHomeRun) {
      this.lastHomeRun = hud.homeRunId;
      this.stats.homeRuns++;
      this.stats.longestHomeRunFeet = Math.max(this.stats.longestHomeRunFeet, hud.homeRunFeet ?? 0);
    }
    const training = this.training.hud();
    const trainingKey = JSON.stringify(training);
    if (trainingKey !== this.trainingHud) {
      this.trainingHud = trainingKey;
      this.onTraining(training);
    }
    this.emitStatus();
  }

  /** At the barber the player turns to the mirrors and the camera looks at their face, leaving the right of the screen for the editor. */
  /** Circles the car on the mechanic's lift while its editor is open. */
  private garageCamera(dt: number) {
    const car = this.downtown.customizing();
    if (!car) return;
    this.garageOrbit += dt * 0.35;
    const reach = car.spec.length * 0.85 + 1.6;
    this.camera.position.set(car.x + Math.sin(this.garageOrbit) * reach, car.y + 1.9, car.z + Math.cos(this.garageOrbit) * reach);
    this.camera.lookAt(car.x, car.y + 0.6, car.z);
  }

  private barberCamera() {
    const heading = this.downtown.barberHeading();
    if (heading === null) return;
    this.player.heading = heading;
    const root = this.avatar.root;
    root.rotation.y = heading;
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const { x, y, z } = root.position;
    this.camera.position.set(x + fx * 1.7, y + 1.55, z + fz * 1.7);
    this.camera.lookAt(x + fz * 0.5, y + 1.4, z - fx * 0.5);
  }

  private emitStatus() {
    const driving = this.driving;
    const status: GameStatus = {
      money: this.economy.money,
      homeRuns: this.stats.homeRuns,
      vehicleHealth: driving ? Math.max(0, Math.round(100 - driving.damage)) : null,
      onFire: !!driving?.burning,
      boost: driving?.spec.tuning ? Math.round(driving.boostCharge * 50) / 50 : null,
      boosting: !!driving?.boosting,
      delivery: this.downtown.delivery,
      leaps: leapsIn(this.context),
      headlights: driving ? this.headlights.on : null,
      night: this.daylight.night,
      route: this.navigation.destination ? { label: this.navigation.destination.label, metres: Math.round(this.navigation.remaining() / 10) * 10 } : null,
      wanted: this.crime.status(),
      gunReady: this.gunReady,
      steal: this.canSteal,
      gameReminder: this.schedule.reminder(this.ballpark.gameOn && this.ballpark.scheduledKind !== null),
      thievingToast: this.crime.thieving.toast,
      thievingToastId: this.crime.thieving.toastId,
      race: this.races.status(),
    };
    const { wanted } = status;
    const key = `${status.money}:${status.homeRuns}:${status.vehicleHealth}:${status.onFire}:${status.boost}:${status.boosting}:${status.leaps}:${status.headlights}:${status.night}:${status.route?.label}:${status.route?.metres}:${status.delivery?.payout}:${status.delivery?.secondsLeft}:${wanted?.level}:${wanted?.state}:${wanted?.lieLow}:${wanted?.coolIn}:${wanted?.respondIn}:${status.gunReady}:${status.steal}:${status.gameReminder}:${status.thievingToastId}:${JSON.stringify(status.race)}`;
    if (key === this.status) return;
    this.status = key;
    this.onStatus(status);
  }

  private stepWalking(dt: number, interact: boolean, steal: boolean, shot: boolean) {
    const move = this.input.move();
    const forward = this.rig.forward();
    this.wish.set(forward.x * move.y - forward.y * move.x, forward.y * move.y + forward.x * move.x);
    const { position } = this.player;
    const walkTo = this.context === 'delivering' ? this.autoWalk : null;
    if (walkTo) {
      this.wish.set(walkTo.x - position.x, walkTo.z - position.z);
      if (this.wish.lengthSq() > 1) this.wish.normalize();
      interact = false;
    }

    this.skids.update(null);
    const moving = move.x * move.x + move.y * move.y > 0.16;
    if (this.training.active) {
      this.stepTraining(dt, interact, moving);
      return;
    }
    const now = performance.now() / 1000;
    if (!this.ballpark.drivesBody && !(this.ballpark.inStance && (!moving || this.ballpark.walkLocked))) {
      const colliders = [...this.nearbyColliders(position.x, position.z, 6), ...this.ballpark.blockers()];
      this.ride.carry(dt, this.player, colliders);
      this.player.update(
        dt,
        this.wish,
        this.input.sprinting() && this.context !== 'delivering',
        this.input.crouching() && this.context !== 'delivering',
        (window) => this.input.takeJump(now, window),
        () => this.input.takeDive(),
        colliders,
      );
      this.ride.land(this.player, this.everyone);
    }

    const park = this.ballpark.update(dt, this.player, this.avatar, interact, moving, this.input.swinging());
    if (park.teleport) {
      this.player.placeAt(park.teleport.spot, park.teleport.heading);
      this.rig.yaw = park.teleport.heading + Math.PI;
      this.ride.clear();
    }
    if (park.stance) this.player.placeAt(park.stance.spot, park.stance.heading);
    if (park.body) {
      position.copy(park.body.position);
      this.player.velocity.copy(park.body.velocity);
      this.player.heading = park.body.heading;
      this.player.onGround = true;
      this.player.crouching = false;
    }
    if (park.stance || park.body) {
      this.ride.clear();
      this.player.stopLeaps();
    }
    if (park.cameraYaw !== null) this.rig.yaw = park.cameraYaw;

    const { velocity } = this.player;
    this.avatar.root.position.copy(position);
    this.avatar.root.rotation.y = this.player.heading;
    if (!park.body) this.avatar.diving(this.player.diveAmount);
    this.avatar.update(dt, Math.hypot(velocity.x, velocity.z), this.player.crouching, !this.player.onGround && this.player.diveAmount === 0);

    const managed = park.prompt || this.ballpark.holdingBat ? null : this.stadium.update(position, interact && !park.used);
    const stand = park.prompt || managed?.prompt || this.ballpark.holdingBat ? null : this.concessions.walk(position, interact && !park.used && !managed?.used);
    const station = park.prompt || managed?.prompt || stand?.prompt || this.ballpark.holdingBat ? null : this.training.offer(position, interact && !park.used && !managed?.used && !stand?.used, this.input.swinging());
    const taken = !!(park.prompt || park.used || managed?.prompt || managed?.used || stand?.prompt || stand?.used || station?.prompt || station?.used || this.ballpark.holdingBat);
    const shop = this.downtown.walk(dt, position, interact && !taken, steal && !taken);
    this.autoWalk = shop.walkTo;
    this.canSteal = shop.prompt.includes('{steal}');
    if (shop.teleport) {
      this.player.placeAt(shop.teleport.spot, shop.teleport.heading);
      this.rig.yaw = shop.teleport.heading + Math.PI;
    }
    if (shop.enter) {
      this.enter(shop.enter);
      return;
    }
    const den = !taken && !shop.prompt && !shop.used && !walkTo ? this.crime.offer(position, null, interact) : null;
    const race = !taken && !shop.prompt && !shop.used && !walkTo && !den?.prompt ? this.races.offer(position, interact, this.raceRefusal(), Math.random) : null;
    if (race?.started) {
      this.startRace();
      return;
    }
    const free = !taken && !shop.prompt && !shop.used && !walkTo && !den?.prompt && !race?.prompt;
    const nearest = free && this.player.onGround ? (this.fleet.nearest(position.x, position.z, position.y) ?? this.crime.nearestLoose(position.x, position.z, position.y)) : null;
    const locked = nearest && !this.crime.isStolen(nearest) ? this.lockedCar(nearest) : null;
    if (nearest && interact && !park.used && !locked) {
      if (!this.ownCar(nearest) && !this.crime.isStolen(nearest)) this.crime.takeParked(nearest, this.crime.streetValue(nearest));
      this.enter(nearest);
      return;
    }
    const jack = free && !nearest && this.player.onGround && position.y < STREET_LEVEL ? (this.traffic.nearest(position.x, position.z) ?? this.tows.nearest(position.x, position.z)) : null;
    if (jack && interact && !park.used && (this.traffic.hijack(jack) || this.tows.hijack(jack))) {
      this.crime.stealCar(jack, this.crime.streetValue(jack));
      this.enter(jack);
      return;
    }
    this.setPrompt(park.prompt || managed?.prompt || stand?.prompt || station?.prompt || shop.prompt || den?.prompt || race?.prompt || (nearest ? this.vehiclePrompt(nearest, locked) : jack ? `E  Steal the ${jack.spec.name}` : ''));
    this.aimGun(shot, taken || !!walkTo);

    if (park.stance) {
      this.rig.yaw += Math.atan2(Math.sin(Math.PI - this.rig.yaw), Math.cos(Math.PI - this.rig.yaw)) * Math.min(1, dt * 6);
      this.rig.pitch += (0.1 - this.rig.pitch) * Math.min(1, dt * 6);
      this.rig.scale = 0.65;
      this.rig.update(dt, park.stance.focus, this.player.height, this.grid.near(position.x, position.z, 16), park.stance.view);
      return;
    }
    this.rig.scale = 1;
    this.rig.update(dt, position, this.player.height, this.grid.near(position.x, position.z, 16), park.view);
  }

  /** A special car this game has not unlocked or bought yet, so it cannot be driven. */
  private lockedCar(vehicle: Vehicle): SpecialCar | null {
    const car = SPECIAL_CARS.find((special) => special === vehicle.spec.kind);
    return car && !this.economy.hasCar(car) ? car : null;
  }

  /** A special car the player has not bought is sold only at the car dealership; any car that is not theirs is stolen. */
  private vehiclePrompt(vehicle: Vehicle, locked: SpecialCar | null): string {
    if (locked) return `The ${vehicle.spec.name} is sold at the car dealership`;
    if (this.ownCar(vehicle)) return `E  Drive your ${vehicle.spec.name}`;
    return this.crime.isStolen(vehicle) ? `E  Drive the stolen ${vehicle.spec.name}` : `E  Steal the ${vehicle.spec.name}`;
  }

  /** The player's own car: bought, the starter, claimed in a garage, or a special car this game owns. */
  private ownCar(vehicle: Vehicle): boolean {
    if (this.downtown.owned.owns(vehicle)) return true;
    const car = SPECIAL_CARS.find((special) => special === vehicle.spec.kind);
    return !!car && this.economy.hasCar(car);
  }

  /** A car standing still in an owned garage that is not the player's yet becomes theirs, and is no longer stolen. */
  private claimGarageCars(dt: number) {
    this.claimCheck -= dt;
    if (this.claimCheck > 0) return;
    this.claimCheck = 0.5;
    for (const vehicle of [...this.fleet.all, ...this.crime.idle(this.driving)]) {
      if (vehicle === this.driving || vehicle.moving || vehicle.wrecked || vehicle.burning || this.ownCar(vehicle) || !this.downtown.homes.garaged(vehicle)) continue;
      this.crime.clear(vehicle);
      if (this.downtown.owned.claim(vehicle)) this.ballpark.announce(`The ${vehicle.spec.name} in your garage is yours now`);
    }
  }

  /** Vehicles a tow truck may take: wrecks, and badly damaged cars that are not the player's, standing still outdoors. */
  private towTargets(): TowTarget[] {
    const targets: TowTarget[] = [];
    const fair = (vehicle: Vehicle) =>
      vehicle !== this.driving &&
      !vehicle.spec.trailer &&
      vehicle.spec.kind !== 'superCar' &&
      vehicle.spec.length <= TOW_TUNING.maxTowedLength &&
      !vehicle.moving &&
      !vehicle.burning &&
      (!vehicle.wrecked || vehicle.wreckTime >= HULK_FIRE) &&
      !this.downtown.homes.garaged(vehicle) &&
      !this.city.garages.at(vehicle.x, vehicle.z, 2) &&
      !this.downtown.indoors(this.towAt.set(vehicle.x, 0, vehicle.z));
    for (const vehicle of this.fleet.all) {
      if (vehicle.baked || !fair(vehicle)) continue;
      const mine = this.downtown.owned.owns(vehicle);
      if (!vehicle.wrecked && (mine || vehicle.damage < SMOKE_AT)) continue;
      targets.push({
        vehicle,
        release: () => {
          if (mine) this.downtown.owned.lose(vehicle);
          this.fleet.retire(vehicle);
        },
      });
    }
    for (const target of this.traffic.towable()) if (fair(target.vehicle)) targets.push(target);
    for (const vehicle of this.crime.idle(this.driving)) {
      if (fair(vehicle) && (vehicle.wrecked || vehicle.damage >= SMOKE_AT)) targets.push({ vehicle, release: () => this.crime.forget(vehicle) });
    }
    return targets;
  }

  /** At a training station the station holds the body and the camera; stepping off puts the player beside it. */
  private stepTraining(dt: number, interact: boolean, moving: boolean) {
    this.avatar.diving(0);
    const step = this.training.update(dt, this.avatar, interact, moving, this.input.swinging());
    const { position } = this.player;
    if (step.body) {
      this.player.placeAt(step.body.position, step.body.heading);
      this.player.onGround = true;
    }
    this.ride.clear();
    if (!this.training.active) {
      this.avatar.root.position.copy(position);
      this.avatar.root.rotation.y = this.player.heading;
      this.avatar.update(dt, 0, false, false);
    }
    this.setPrompt(step.prompt);
    this.rig.scale = 1;
    this.rig.update(dt, position, this.player.height, this.grid.near(position.x, position.z, 16), step.view);
  }

  /** Traffic first, then every vehicle that moves, in substeps, with their crashes resolved. */
  private stepVehicles(dt: number) {
    const { everyone, fleet, traffic, driving, player } = this;
    everyone.length = 0;
    for (const vehicle of fleet.all) everyone.push(vehicle);
    for (const vehicle of traffic.vehicles) everyone.push(vehicle);
    const trucks = this.downtown.trucks.vehicles;
    for (const vehicle of trucks) everyone.push(vehicle);
    const tows = this.tows.vehicles;
    for (const vehicle of tows) everyone.push(vehicle);
    const lawful = everyone.length;
    const others = this.roadUsers;
    others.length = 0;
    others.push(...fleet.live, ...trucks, ...tows);
    for (const vehicle of [...this.crime.vehicles(), ...this.races.vehicles()]) {
      everyone.push(vehicle);
      others.push(vehicle);
    }
    const walker = !driving && !this.ride.riding ? new THREE.Vector2(player.position.x, player.position.z) : null;
    traffic.update(dt, others, walker, driving, player.position);
    const obstacles = fleet.live.flatMap((vehicle) => vehicle.points());
    for (let n = lawful; n < everyone.length; n++) obstacles.push(...(everyone[n]?.points() ?? []));
    if (walker) obstacles.push(walker);
    const cars = traffic.vehicles.flatMap((vehicle) => vehicle.points());
    this.downtown.update(dt, player.position, obstacles, cars);
    obstacles.push(...cars);
    for (const vehicle of trucks) obstacles.push(...vehicle.points());
    this.tows.update(dt, obstacles, () => this.towTargets(), { x: driving ? driving.x : player.position.x, z: driving ? driving.z : player.position.z, onFoot: walker !== null, driving, camera: this.camera });
    this.tows.sweep(player.position.x, player.position.z);
    this.claimGarageCars(dt);
    fleet.cull(player.position.x, player.position.z);
    traffic.cull(player.position.x, player.position.z);
    if (driving) {
      const move = this.input.move();
      this.control.throttle = move.y;
      this.control.steer = move.x;
      this.control.handbrake = this.input.handbrake();
      this.control.boost = this.input.boosting();
      if (this.races.holding) Object.assign(this.control, { throttle: 0, handbrake: true, boost: false });
    }
    this.crashes.simulate(dt, driving, driving ? this.control : null, everyone, this.world, [...this.crime.pilots(), ...this.races.pilots()]);
  }

  private stepDriving(dt: number, vehicle: Vehicle, interact: boolean) {
    this.player.position.set(vehicle.x, vehicle.y, vehicle.z);
    this.skids.update(vehicle);

    this.canSteal = false;
    this.gunReady = false;
    this.crime.gun.model.visible = false;
    if (vehicle === this.races.car) {
      this.stepRacing(dt, vehicle, interact);
      return;
    }
    const shop = this.downtown.drive(vehicle, interact && !vehicle.burning);
    if (shop.exit && this.exit(vehicle)) return;
    const fence = shop.prompt || shop.used || vehicle.burning ? null : this.crime.offer(this.player.position, vehicle, interact);
    if (fence?.sold) {
      this.exit(vehicle);
      this.crime.sellCar(fence.sold);
      return;
    }
    const slow = Math.hypot(vehicle.speed, vehicle.slip) < EXIT_SPEED;
    if (interact && !shop.used && !fence?.used && (slow || vehicle.burning) && this.exit(vehicle, !slow)) return;
    this.setPrompt(vehicle.burning ? 'E  Get out, it is on fire!' : shop.prompt || fence?.prompt || (slow ? 'E  Get out' : ''));
    this.followVehicle(dt, vehicle);
  }

  private followVehicle(dt: number, vehicle: Vehicle) {
    this.rig.follow(vehicle.travelHeading, dt);
    this.rig.scale = THREE.MathUtils.clamp((vehicle.spec.length / 2 + rearReach(vehicle.spec)) / 4, 1.3, 3.5);
    this.rig.update(dt, this.player.position, vehicle.height, this.grid.near(vehicle.x, vehicle.z, 30));
  }

  /** At the wheel of the race car: no stores or fences, and getting out quits the race. */
  private stepRacing(dt: number, vehicle: Vehicle, interact: boolean) {
    const slow = Math.hypot(vehicle.speed, vehicle.slip) < EXIT_SPEED;
    if (interact && (slow || vehicle.burning)) {
      this.ballpark.announce('You quit the race');
      this.leaveRace();
      return;
    }
    this.setPrompt(vehicle.burning ? 'E  Get out, it is on fire!' : slow ? 'E  Quit the race' : '');
    this.followVehicle(dt, vehicle);
  }

  /** Why a race starter will not race right now, or null when they will. */
  private raceRefusal(): string | null {
    if (this.crime.level > 0 || this.crime.policeOut) return 'lose the police first';
    if (this.downtown.delivery) return 'deliver your pizza first';
    return null;
  }

  /** Puts the player at the wheel of their car on the grid the race starter just set up. */
  private startRace() {
    const car = this.races.car;
    if (!car) return;
    this.autoWalk = null;
    this.enter(car);
    this.player.position.set(car.x, car.y, car.z);
    this.rig.yaw = car.heading + Math.PI;
  }

  /** Takes the race cars away and stands the player beside the starter, unless the police have them. */
  private leaveRace() {
    if (this.driving && this.driving === this.races.car) {
      this.driving = null;
      this.headlights.detach();
    }
    const back = this.races.end();
    if (!back || this.crime.frozen) return;
    this.player.placeAt(new THREE.Vector3(back.x, CURB_HEIGHT, back.z), back.heading);
    this.avatar.root.visible = true;
    this.rig.yaw = back.heading + Math.PI;
    this.ride.clear();
  }

  private enter(vehicle: Vehicle) {
    this.fleet.wake(vehicle);
    this.ride.clear();
    this.driving = vehicle;
    this.avatar.root.visible = false;
    this.headlights.attach(vehicle, this.daylight.night);
  }

  /** Gets out, on foot, next to the vehicle; bailing out of a moving one leaves it rolling. */
  private exit(vehicle: Vehicle, bail = false): boolean {
    const { spec, heading } = vehicle;
    const forward = new THREE.Vector2(Math.sin(heading), Math.cos(heading));
    const left = new THREE.Vector2(Math.cos(heading), -Math.sin(heading));
    const reach = spec.width / 2 + 0.7;
    const candidates = [
      left.clone().multiplyScalar(reach).addScaledVector(forward, spec.frontAxle * 0.5),
      left.clone().multiplyScalar(-reach).addScaledVector(forward, spec.frontAxle * 0.5),
      forward.clone().multiplyScalar(spec.length / 2 + 0.9),
      forward.clone().multiplyScalar(-rearReach(spec) - 0.9),
    ];
    const colliders = this.nearbyColliders(vehicle.x, vehicle.z, rearReach(spec) + 4);
    const spot = new THREE.Vector3();
    for (const offset of candidates) {
      const x = vehicle.x + offset.x;
      const z = vehicle.z + offset.y;
      spot.set(x, this.groundAt(x, z, vehicle.y + 0.3), z);
      if (this.player.fits(spot, colliders)) break;
      spot.set(vehicle.x, vehicle.y + vehicle.height, vehicle.z);
    }
    if (!bail) vehicle.stop();
    this.driving = null;
    this.headlights.detach();
    this.player.placeAt(spot, heading);
    this.avatar.root.visible = true;
    return true;
  }

  private nearbyColliders(x: number, z: number, reach: number): THREE.Box3[] {
    const crime = this.crime.vehicles().filter((vehicle) => Math.abs(vehicle.x - x) < reach + 12 && Math.abs(vehicle.z - z) < reach + 12);
    return [
      ...this.grid.near(x, z, reach),
      ...this.fleet.colliders(x, z, reach),
      ...this.traffic.colliders,
      ...this.tows.vehicles.flatMap((vehicle) => vehicle.colliders),
      ...crime.flatMap((vehicle) => vehicle.colliders),
    ];
  }

  /** Shows the gun while the police are out and the player is free on foot, and fires it along the camera on a click. */
  private aimGun(shot: boolean, busy: boolean) {
    const context = this.context;
    this.gunReady = this.crime.ownsGun && this.crime.policeOut && !busy && !this.ballpark.holdingBat && (context === 'onFoot' || context === 'indoors');
    this.crime.gun.model.visible = this.gunReady;
    if (!this.gunReady || !shot) return;
    const forward = this.rig.forward();
    this.player.heading = Math.atan2(forward.x, forward.y);
    this.avatar.root.rotation.y = this.player.heading;
    const { position } = this.player;
    this.crime.shoot(new THREE.Vector3(position.x, position.y + 1.3, position.z), forward.x, forward.y);
  }

  /** Lying tased on the ground, or waiting in a cell at the station until bail is paid. */
  private stepHeld(dt: number, interact: boolean) {
    this.canSteal = false;
    this.gunReady = false;
    this.crime.gun.model.visible = false;
    this.autoWalk = null;
    this.ride.clear();
    this.skids.update(null);
    const { position } = this.player;
    if (this.driving) this.exit(this.driving);
    const jailed = !!this.crime.jail;
    this.avatar.root.visible = !jailed;
    this.avatar.root.position.copy(position);
    this.avatar.diving(jailed ? 0 : 1);
    this.avatar.update(dt, 0, false, false);
    this.setPrompt(jailed ? this.crime.offer(position, null, interact).prompt : 'Tased! The officer is cuffing you');
    this.rig.scale = 1;
    this.rig.update(dt, position, this.player.height, this.grid.near(position.x, position.z, 16));
  }

  /** The police and the heat: steps them with where the player is and takes the player in once tased. */
  private stepCrime(dt: number) {
    const driving = this.driving;
    const { position, velocity } = this.player;
    this.crime.night = this.daylight.night;
    const arrested = this.crime.update(dt, {
      x: driving ? driving.x : position.x,
      y: driving ? driving.y : position.y,
      z: driving ? driving.z : position.z,
      vx: driving ? Math.sin(driving.heading) * driving.speed : velocity.x,
      vz: driving ? Math.cos(driving.heading) * driving.speed : velocity.z,
      vehicle: driving,
      home: driving ? null : this.downtown.homeAt(position),
      indoors: !driving && this.context === 'indoors',
    });
    if (!arrested) return;
    const cell = this.crime.arrest();
    if (cell) this.player.placeAt(cell, this.crime.cellHeading);
    this.avatar.diving(0);
  }

  /** An explosion throws the player out of the vehicle that blew and knocks them off their feet nearby. */
  private blast(vehicle: Vehicle, x: number, z: number, radius: number) {
    if (vehicle === this.driving) this.exit(vehicle, true);
    const { position, velocity } = this.player;
    const dx = position.x - x;
    const dz = position.z - z;
    const distance = Math.hypot(dx, dz);
    this.crashes.shake = Math.max(this.crashes.shake, THREE.MathUtils.clamp(1.2 - distance / 40, 0, 1.1));
    if (distance >= radius || Math.abs(position.y - vehicle.y) > 3) return;
    const force = 1 - distance / radius;
    const away = distance > 0.01 ? 1 / distance : 0;
    velocity.x += (away ? dx * away : 1) * THROWN_SPEED * force;
    velocity.z += (away ? dz * away : 0) * THROWN_SPEED * force;
    velocity.y = Math.max(velocity.y, THROWN_LIFT * force);
    this.player.onGround = false;
  }

  private shakeCamera() {
    const shake = this.crashes.shake;
    if (shake < 0.002) return;
    this.camera.position.x += (Math.random() - 0.5) * shake;
    this.camera.position.y += (Math.random() - 0.5) * shake;
    this.camera.position.z += (Math.random() - 0.5) * shake;
  }

  /** The top of whatever low surface (road, curb, ramp) is under a point, ignoring anything too tall to drive up. */
  private groundAt(x: number, z: number, y: number): number {
    let ground = Math.max(0, this.city.garages.surface(x, z, y + 0.4));
    for (const box of this.grid.query(x, z, x, z)) {
      if (x < box.min.x || x > box.max.x || z < box.min.z || z > box.max.z) continue;
      if (box.max.y <= y + 0.4 && box.max.y > ground) ground = box.max.y;
    }
    return ground;
  }

  private setPrompt(text: string) {
    if (text === this.prompt) return;
    this.prompt = text;
    this.onPrompt(text);
  }
}
