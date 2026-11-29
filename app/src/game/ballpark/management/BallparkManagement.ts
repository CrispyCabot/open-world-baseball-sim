import {
  FACILITIES,
  FACILITY_MIN_TIER,
  FACILITY_NAMES,
  FACILITY_NEEDS,
  FACILITY_PRICES,
  PLOT_NAMES,
  PLOT_PRICES,
  PLOTS,
  STADIUM_LAYOUT,
  STADIUM_TIERS,
  TIER_NAMES,
  TIER_PLOTS,
  TIER_PRICES,
  formatMoney,
  migrateStadium,
  plotTier,
  tierIndex,
  type Facility,
  type Plot,
  type StadiumState,
  type StadiumTier,
} from '@owbs/shared';
import * as THREE from 'three';
import type { Area } from '../../Area.js';
import { audio } from '../../audio/audio.js';
import { bake } from '../../bake.js';
import type { City } from '../../City.js';
import type { ColliderGrid } from '../../ColliderGrid.js';
import { disposeTree } from '../../dispose.js';
import type { Economy } from '../../Economy.js';
import type { Minimap } from '../../Minimap.js';
import { PlotMarkers } from '../../plots/PlotMarkers.js';
import { PLOT_SPECS, TIER_EXPANSIONS } from '../../plots/plots.js';
import { buildBullpen } from './bullpen.js';
import type { Fleet } from '../../vehicles/Fleet.js';
import type { PracticeGameHud } from '../../practiceGame/PracticeGameHud.js';
import type { Ballpark } from '../Ballpark.js';
import { HOME, setFieldShape, toField } from '../field.js';
import {
  FACILITY_BLURBS,
  buildBattingCages,
  buildExecutiveOffices,
  buildWeightRoom,
  facilityAllowed,
} from './facilities.js';
import { buildDugouts, homeBench } from './dugouts.js';
import { buildLights } from './lightTowers.js';
import type { FacilityRow } from './FacilityRow.js';
import type { LightRig } from './LightRig.js';
import type { ManagementAction } from './ManagementAction.js';
import type { ManagementStep } from './ManagementStep.js';
import type { PlotSale } from './PlotSale.js';
import type { ManagementView } from './ManagementView.js';
import { ParkBuilder } from './ParkBuilder.js';
import type { ScoreboardFace } from './ScoreboardFace.js';
import { buildStadium } from './stadium.js';
import { buildHallInterior } from './hallBuilder.js';
import type { HallOfFame } from './HallOfFame.js';
import { inside, toLocal } from '../../buildings/frame.js';
import type { OfficeRoom } from './OfficeRoom.js';
import type { TrainingSpot } from '../../training/TrainingSpot.js';
import { LIGHTS_SWITCH, TIER_LOOKS } from './tiers.js';
import type { PointOfInterest } from '../../worldmap/PointOfInterest.js';
import type { TierRow } from './TierRow.js';

/** Always four spot lights in the scene, at zero while the lights are off, so no material ever recompiles. */
const SPOTS = 4;
const SPOT_LUX = 1.1;
const SWITCH_REACH = 1.6;
const SIGN_REACH = 3;
const OFFICE_LUX = 18;

function listNames(names: readonly string[]): string {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** The ballpark as a business: its tier, the plots bought round it, its facilities and the lights switch. */
export class BallparkManagement {
  readonly group = new THREE.Group();
  private tier: StadiumTier = 'sandlot';
  private readonly plots = new Set<Plot>();
  private readonly facilities = new Set<Facility>();
  private lightsOn = false;
  /** Whether it was dark last frame, null until the first frame, so auto lights act only as dusk or dawn passes. */
  private dark: boolean | null = null;
  private readonly grown = new Set<StadiumTier>();
  private readonly markers = new PlotMarkers();
  private readonly spots: THREE.SpotLight[] = [];
  private park: THREE.Group | null = null;
  private parkColliders: THREE.Box3[] = [];
  private rig: LightRig | null = null;
  private boards: ScoreboardFace[] = [];
  private boardGame: PracticeGameHud | null = null;
  private boardKey = '';
  /** Always in the scene, dark until the offices are built, so adding them never changes the light count. */
  private readonly officeLight = new THREE.PointLight('#fff1d6', 0, 14, 2);
  private office: OfficeRoom | null = null;
  /** The roofed rooms of the park in field space (the weight room and the offices' ground floor), lit as indoors. */
  private rooms: Area[] = [];
  private hall: HallOfFame | null = null;
  /** Called after every rebuild with the tier just built, for whatever sits in the park's stands. */
  onRebuild: (tier: StadiumTier) => void = () => {};
  /** The training stations of the weight room and batting cages as last built, in field space. */
  training: TrainingSpot[] = [];
  /** What the player owns on a plot, by name, all of which must be sold before the park grows into it. */
  occupants: (plot: Plot) => string[] = () => [];
  /** Called with a tier's plots as the park grows into them, so whatever stood there can be torn down. */
  onGrow: (plots: readonly Plot[]) => void = () => {};
  private readonly local = new THREE.Vector3();

  constructor(
    private readonly economy: Economy,
    private readonly ballpark: Ballpark,
    private readonly city: City,
    private readonly fleet: Fleet,
    private readonly grid: ColliderGrid,
    private readonly minimap: Minimap,
    /** The player's career as label and value rows, for the hall of fame's board. */
    private readonly career: () => [string, string][],
    /** Whether the team has won a tier's championship, which Standard needs before the next upgrade. */
    private readonly champion: (tier: StadiumTier) => boolean,
  ) {
    for (let n = 0; n < SPOTS; n++) {
      const spot = new THREE.SpotLight('#fff4e0', 0, 0, 0.7, 0.5, 2);
      this.spots.push(spot);
      this.group.add(spot, spot.target);
    }
    this.group.add(this.officeLight);
    this.group.add(this.markers.group);
    grid.add(this.markers.colliders);
    this.refreshMarkers();
  }

  state(): StadiumState {
    return { tier: this.tier, plots: [...this.plots], facilities: [...this.facilities], lightsOn: this.lightsOn, layout: STADIUM_LAYOUT };
  }

  restore(saved: StadiumState) {
    const state = migrateStadium(saved);
    this.tier = state.tier;
    for (const plot of state.plots) this.plots.add(plot);
    for (const facility of state.facilities) this.facilities.add(facility);
    this.lightsOn = state.lightsOn;
    if (this.tier !== 'sandlot' || this.facilities.size > 0) this.rebuild();
    else this.refreshMarkers();
  }

  private get owned(): boolean {
    return this.economy.owns('ballpark');
  }

  /** True once the lights are built, so games can be booked for the evening. */
  get lit(): boolean {
    return this.facilities.has('lights');
  }

  get currentTier(): StadiumTier {
    return this.tier;
  }

  private get nextTier(): StadiumTier | null {
    return STADIUM_TIERS[tierIndex(this.tier) + 1] ?? null;
  }

  update(position: THREE.Vector3, interact: boolean): ManagementStep {
    const at = toField(position, this.local);
    const step: ManagementStep = { prompt: '', used: false };
    this.refreshMarkers();
    if (this.rig && Math.hypot(at.x - LIGHTS_SWITCH.x, at.z - LIGHTS_SWITCH.z) < SWITCH_REACH) {
      step.prompt = `E  Turn the lights ${this.lightsOn ? 'off' : 'on'}`;
      if (interact) {
        this.switchLights(!this.lightsOn);
        step.used = true;
      }
      return step;
    }
    const hall = this.hall;
    if (hall && inside(hall.frame, position.x, position.z)) {
      hall.board.show(this.career());
      const { s, v } = toLocal(hall.frame, position.x, position.z);
      step.prompt = hall.exhibits.find((exhibit) => s > exhibit.s0 && s < exhibit.s1 && v > exhibit.v0 && v < exhibit.v1)?.caption ?? '';
      return step;
    }
    const floor = this.office?.floor;
    if (floor && at.x > floor.x0 && at.x < floor.x1 && at.z > floor.z0 && at.z < floor.z1 && at.y < 3) {
      step.prompt = 'E  Run the team: roster, recruiting, training and the season';
      if (interact) {
        step.used = true;
        this.ballpark.openManagement('team');
      }
      return step;
    }
    const plot = this.markers.near(position.x, position.z, SIGN_REACH);
    if (!plot) return step;
    const tier = TIER_NAMES[plotTier(plot)];
    const sell = this.sellFirst([plot]);
    if (this.plots.has(plot)) {
      step.prompt = `Your plot. The ballpark grows into it at ${tier}${sell ? `. ${sell}` : ''}`;
      return step;
    }
    if (!this.owned) {
      step.prompt = `${PLOT_NAMES[plot]}, needed for ${tier}. Buy the ballpark first`;
      return step;
    }
    if (sell) {
      step.prompt = `${PLOT_NAMES[plot]}, needed for ${tier}. ${sell}`;
      return step;
    }
    step.prompt = `E  Buy the ${PLOT_NAMES[plot].toLowerCase()}: ${formatMoney(PLOT_PRICES[plot])}, needed for ${tier}`;
    if (interact) {
      step.used = true;
      if (this.economy.spend(PLOT_PRICES[plot])) {
        this.plots.add(plot);
        this.refreshMarkers();
        audio.play('city.plot.sold', { at: PLOT_SPECS[plot].sign });
        this.ballpark.announce(`Plot bought. Needed for ${tier}`);
      } else this.ballpark.announce('Not enough money for this plot');
    }
    return step;
  }

  /** True inside a walk-in building of the park's own, such as the hall of fame. */
  indoors(position: THREE.Vector3): boolean {
    return !!this.hall && inside(this.hall.frame, position.x, position.z);
  }

  /** True under one of the park's own roofs: the hall of fame, the weight room or the executive offices. */
  sheltered(position: THREE.Vector3): boolean {
    if (this.indoors(position)) return true;
    const at = toField(position, this.local);
    return at.y < 4 && this.rooms.some((room) => at.x > room.x0 && at.x < room.x1 && at.z > room.z0 && at.z < room.z1);
  }

  /** With auto lights, turns the lights on as night falls and off as day breaks; the switch still works in between. */
  setDark(dark: boolean) {
    const was = this.dark;
    this.dark = dark;
    if (was === dark) return;
    this.applyBeams();
    if (was === null || !this.facilities.has('autoLights')) return;
    this.switchLights(dark, dark ? 'Ballpark lights on for the night' : 'Ballpark lights off for the day');
  }

  private switchLights(on: boolean, note = on ? 'Lights on' : 'Lights off') {
    if (this.lightsOn === on) return;
    this.lightsOn = on;
    this.applyLights();
    if (this.rig) this.ballpark.announce(note);
  }

  view(): Omit<ManagementView, 'team'> {
    const current = tierIndex(this.tier);
    const money = this.economy.money;
    const tiers = STADIUM_TIERS.map((id, index): TierRow => {
      const status = index < current ? 'built' : index === current ? 'current' : index === current + 1 ? 'next' : 'later';
      const plots = TIER_PLOTS[id].map((plot) => ({
        id: plot,
        name: PLOT_NAMES[plot],
        price: PLOT_PRICES[plot],
        owned: this.plots.has(plot),
        where: PLOT_SPECS[plot].where,
        sellFirst: this.occupants(plot),
      }));
      const missing = plots.filter((plot) => !plot.owned).length;
      const unwon = this.economy.rules.upgradeNeedsChampionship && !this.champion(this.tier);
      const sell = this.sellFirst(TIER_PLOTS[id]);
      const reason =
        status !== 'next'
          ? ''
          : unwon
            ? `Win the ${TIER_NAMES[this.tier]} championship first: start a season on the Team tab`
            : missing > 0
            ? `Buy the ${missing === 1 ? 'plot' : `${missing} plots`} below first: walk up to the sale sign and press Use`
            : sell
              ? sell
              : money < TIER_PRICES[id]
              ? 'Not enough money'
              : '';
      return { id, name: TIER_NAMES[id], blurb: TIER_LOOKS[id].blurb, price: TIER_PRICES[id], status, plots, canBuy: status === 'next' && reason === '', reason };
    });
    const facilities = FACILITIES.map((id): FacilityRow => {
      const owned = this.facilities.has(id);
      const allowed = facilityAllowed(id, this.tier);
      const needs = FACILITY_NEEDS[id];
      const reason = owned
        ? ''
        : !allowed
          ? `Needs the ${TIER_NAMES[FACILITY_MIN_TIER[id]]} park`
          : needs && !this.facilities.has(needs)
            ? `Build the ${FACILITY_NAMES[needs].toLowerCase()} first`
            : money < FACILITY_PRICES[id]
              ? 'Not enough money'
              : '';
      return { id, name: FACILITY_NAMES[id], blurb: FACILITY_BLURBS[id], price: FACILITY_PRICES[id], owned, canBuy: !owned && reason === '', reason };
    });
    return {
      money,
      tierName: TIER_NAMES[this.tier],
      tiers,
      facilities,
      lightsOwned: this.facilities.has('lights'),
      lightsOn: this.lightsOn,
      autoLights: this.facilities.has('autoLights'),
    };
  }

  /** Makes a purchase from the management screen and says how it went. */
  act(action: Exclude<ManagementAction, { kind: 'team' }>): string {
    if (!this.owned) return 'Buy the ballpark first';
    if (action.kind === 'upgrade') {
      const next = this.nextTier;
      const row = this.view().tiers.find((tier) => tier.id === next);
      if (!next || !row) return 'The ballpark is already at the top tier';
      if (!row.canBuy || !this.economy.spend(TIER_PRICES[next])) return row.reason || 'Not enough money';
      this.tier = next;
      this.rebuild();
      return `Upgraded to a ${TIER_NAMES[next]} ballpark`;
    }
    const { facility } = action;
    const row = this.view().facilities.find((item) => item.id === facility);
    if (!row || row.owned) return `${FACILITY_NAMES[facility]} already built`;
    if (!row.canBuy || !this.economy.spend(FACILITY_PRICES[facility])) return row.reason || 'Not enough money';
    this.facilities.add(facility);
    if (facility === 'autoLights') {
      this.switchLights(!!this.dark);
      return `Auto lights fitted. The lights are ${this.lightsOn ? 'on' : 'off'} and now follow dusk and dawn`;
    }
    this.rebuild();
    return facility === 'lights' ? 'Lights built. The switch box is just past the backstop on the first base side' : `${FACILITY_NAMES[facility]} built`;
  }

  plotSale(): PlotSale {
    const left = PLOTS.filter((plot) => !this.plots.has(plot));
    const total = left.reduce((sum, plot) => sum + PLOT_PRICES[plot], 0);
    const sell = this.sellFirst(left);
    const reason = left.length === 0 ? 'Every plot is yours' : !this.owned ? 'Buy the ballpark first' : sell ? sell : this.economy.money < total ? 'Not enough money' : '';
    return { count: left.length, total, reason };
  }

  buyAllPlots(): string {
    const sale = this.plotSale();
    if (sale.reason || !this.economy.spend(sale.total)) return sale.reason || 'Not enough money';
    for (const plot of PLOTS) this.plots.add(plot);
    this.refreshMarkers();
    return `Bought ${sale.count === 1 ? 'the last plot' : `all ${sale.count} plots`} for ${formatMoney(sale.total)}`;
  }

  /** The plots still to grow into, the facilities built and where they stand in the world, for the city map. */
  mapPoints(): PointOfInterest[] {
    const points: PointOfInterest[] = [];
    for (const plot of PLOTS) {
      const tier = plotTier(plot);
      if (this.grown.has(tier)) continue;
      const { sign } = PLOT_SPECS[plot];
      const owned = this.plots.has(plot);
      const detail = owned ? `Owned, for ${TIER_NAMES[tier]}` : `For sale, ${formatMoney(PLOT_PRICES[plot])}`;
      points.push({ id: `plot:${plot}`, kind: owned ? 'plotOwned' : 'plotForSale', label: PLOT_NAMES[plot], detail, x: sign.x, z: sign.z, owned });
    }
    const facility = (id: string, kind: PointOfInterest['kind'], label: string, spots: readonly THREE.Vector3[]) => {
      if (spots.length === 0) return;
      const x = spots.reduce((sum, spot) => sum + spot.x, 0) / spots.length;
      const z = spots.reduce((sum, spot) => sum + spot.z, 0) / spots.length;
      points.push({ id, kind, label, x: HOME.x + x, z: HOME.z + z });
    };
    const exits = (stations: readonly string[]) => this.training.filter((spot) => stations.includes(spot.station)).map((spot) => spot.exit);
    facility('facility:weightRoom', 'weightRoom', FACILITY_NAMES.weightRoom, exits(['bench', 'treadmill']));
    facility('facility:battingCages', 'battingCages', FACILITY_NAMES.battingCages, exits(['cage']));
    facility('facility:bullpen', 'bullpen', FACILITY_NAMES.bullpen, exits(['mound']));
    const floor = this.office?.floor;
    if (this.hall) points.push({ id: 'stadium:hallOfFame', kind: 'hallOfFame', label: 'Hall of Fame', x: this.hall.frame.x, z: this.hall.frame.z });
    if (floor) facility('facility:executiveOffices', 'offices', FACILITY_NAMES.executiveOffices, [new THREE.Vector3((floor.x0 + floor.x1) / 2, 0, (floor.z0 + floor.z1) / 2)]);
    return points;
  }

  /** Puts a practice game's score on every scoreboard in the park, or their own look with none on; repaints only on a change. */
  showGame(game: PracticeGameHud | null) {
    const key = game
      ? JSON.stringify([game.away.innings, game.away.runs, game.away.hits, game.away.batting, game.home.innings, game.home.runs, game.home.hits, game.home.batting, game.inning, game.top, game.balls, game.strikes, game.outs, game.final])
      : '';
    if (key === this.boardKey) return;
    this.boardKey = key;
    this.boardGame = game;
    for (const board of this.boards) board.show(game);
  }

  /** What still has to be sold before the park can take these plots, as a sentence, or an empty string. */
  private sellFirst(plots: readonly Plot[]): string {
    const names = plots.flatMap((plot) => this.occupants(plot));
    if (!names.length) return '';
    return `Sell ${listNames(names)} first: ${names.length === 1 ? 'it stands' : 'they stand'} where the ballpark grows`;
  }

  private refreshMarkers() {
    const next = this.nextTier;
    for (const plot of Object.keys(PLOT_SPECS) as Plot[]) {
      const tier = plotTier(plot);
      if (this.grown.has(tier)) this.markers.set(plot, 'built');
      else if (this.plots.has(plot)) this.markers.set(plot, 'owned');
      else this.markers.set(plot, this.owned && tier === next ? 'needed' : 'forSale');
    }
  }

  private rebuild() {
    const look = TIER_LOOKS[this.tier];
    const has = (facility: Facility) => this.facilities.has(facility) && facilityAllowed(facility, this.tier);
    if (setFieldShape(look.shape)) this.ballpark.stopPractices();
    const field = this.ballpark.restyleField(look.field, !has('dugouts'));
    this.grid.remove(field.removed);
    this.grid.add(field.added);
    for (const tier of STADIUM_TIERS.slice(0, tierIndex(this.tier) + 1)) {
      const grown = TIER_EXPANSIONS[tier];
      if (!grown || this.grown.has(tier)) continue;
      grown.areas.forEach((area, n) => this.grid.remove(this.city.clearArea(area, n === 0 ? grown.blocks : [])));
      for (const area of grown.areas) this.fleet.clearArea(area);
      this.grown.add(tier);
      this.onGrow(TIER_PLOTS[tier]);
    }

    this.clearPark();
    const builder = new ParkBuilder();
    this.boards = buildStadium(builder, look);
    if (this.boardGame) for (const board of this.boards) board.show(this.boardGame);
    this.rig = has('lights') ? buildLights(builder, this.tier, this.lightsOn) : null;
    this.ballpark.setRacks(has('dugouts') ? buildDugouts(builder, this.tier) : null);
    this.ballpark.setBench(homeBench(this.tier, has('dugouts')));
    this.training = [
      ...(has('weightRoom') ? buildWeightRoom(builder, this.tier) : []),
      ...(has('battingCages') ? buildBattingCages(builder, this.tier) : []),
      ...(has('bullpen') ? buildBullpen(builder, this.tier) : []),
    ];
    this.office = has('executiveOffices') ? buildExecutiveOffices(builder, this.tier) : null;
    if (this.office) this.officeLight.position.copy(this.office.light).add(HOME);
    this.officeLight.intensity = this.office ? OFFICE_LUX : 0;
    this.rooms = [...(has('weightRoom') ? [look.spots.weightRoom] : []), ...(this.office ? [this.office.floor] : [])];
    bake(builder.group);
    const hall = look.pieces.find((piece) => piece.kind === 'hall');
    if (hall) {
      this.hall = buildHallInterior(hall, look.palette);
      this.hall.board.show(this.career());
      this.hall.builder.bake();
      this.group.add(this.hall.builder.group);
      this.grid.add(this.hall.builder.colliders);
    }
    this.park = builder.group;
    this.parkColliders = builder.colliders;
    this.group.add(this.park);
    this.grid.add(this.parkColliders);
    this.applyLights();
    this.refreshMarkers();
    const lots: Area[] = [...this.grown].flatMap((tier) => {
      const grown = TIER_EXPANSIONS[tier];
      return grown ? grown.areas : [];
    });
    this.minimap.redraw([...this.city.colliders, ...this.parkColliders], lots);
    this.onRebuild(this.tier);
  }

  /** Interior paints are shared with the city's interiors, so only the hall's geometry and its own textures go. */
  private clearHall() {
    const hall = this.hall;
    if (!hall) return;
    this.grid.remove(hall.builder.colliders);
    hall.builder.group.removeFromParent();
    hall.builder.group.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    hall.board.dispose();
    for (const atlas of hall.atlases) atlas.dispose();
    this.hall = null;
  }

  private clearPark() {
    this.clearHall();
    if (!this.park) return;
    this.grid.remove(this.parkColliders);
    this.group.remove(this.park);
    disposeTree(this.park);
    if (this.rig) {
      const halo = this.rig.halos[0]?.material;
      halo?.map?.dispose();
      halo?.dispose();
    }
    this.park = null;
    this.parkColliders = [];
    this.boards = [];
  }

  private applyBeams() {
    if (this.rig?.beam) this.rig.beam.visible = this.lightsOn && this.dark === true;
  }

  private applyLights() {
    const rig = this.rig;
    const on = !!rig && this.lightsOn;
    const banks = rig ? [...rig.banks].sort((a, b) => a.at.z - b.at.z) : [];
    const chosen = banks.length > SPOTS ? [...banks.slice(0, SPOTS / 2), ...banks.slice(-SPOTS / 2)] : banks;
    this.spots.forEach((spot, index) => {
      const bank = chosen[index];
      if (!bank || !on) {
        spot.intensity = 0;
        return;
      }
      spot.position.copy(bank.at).add(HOME);
      spot.target.position.copy(bank.aim).add(HOME);
      spot.intensity = SPOT_LUX * bank.at.distanceToSquared(bank.aim);
    });
    if (!rig) return;
    rig.lamp.emissiveIntensity = on ? 2.6 : 0;
    rig.lamp.color.set(on ? '#fffaf0' : '#b9bcbf');
    for (const halo of rig.halos) halo.visible = on;
    this.applyBeams();
    rig.indicator.color.set(on ? '#2fd16b' : '#c0392b');
    rig.indicator.emissive.set(on ? '#2fd16b' : '#c0392b');
    rig.indicator.emissiveIntensity = on ? 1.6 : 0.5;
  }
}
