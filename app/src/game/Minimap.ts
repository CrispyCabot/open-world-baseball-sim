import type * as THREE from 'three';
import type { Area } from './Area.js';
import type { SearchArea } from './crime/SearchArea.js';
import { BASE_PATH, HOME, INFIELD_SCALE, MOUND, fenceLine, sideWall } from './ballpark/field.js';
import { BALLPARK_LOT, BLOCK_INDICES, BLOCK_SIZE, CITY_HALF, PARK_BLOCK, PLAZA_BLOCK, blockCenter, inBallparkBlocks } from './layout.js';
import type { CityLayout } from './CityLayout.js';
import type { GarageOutline } from './garages/GarageOutline.js';
import type { MinimapIcon } from './MinimapIcon.js';
import type { RouteProgress } from './navigation/RouteProgress.js';
import type { TowMarker } from './streets/TowMarker.js';
import type { Vehicle } from './vehicles/Vehicle.js';
import { drawPin, drawPoiIcon, traceRoute } from './worldmap/marks.js';

const PIXELS_PER_METRE = 3;
export const EDGE = CITY_HALF + 12;
const MIN_BUILDING = 2.5;
const WALL_HEIGHT = 60;
export const MAP_COLOURS = {
  outside: '#4f6b3e',
  road: '#3b3e42',
  pavement: '#8d8a82',
  building: '#5d5a55',
  park: '#5f8f4a',
  plaza: '#b3aa98',
  grass: '#5d9447',
  dirt: '#a8774f',
  fence: '#24452f',
  wall: '#2a2c2e',
  garage: '#9c9890',
  ramp: '#6f6c66',
  bayLine: '#e9e6dc',
};

/** Paints the city in world metres onto whatever transform ctx has, so a bitmap and the zoomable map look the same. */
export function paintCity(ctx: CanvasRenderingContext2D, buildings: readonly THREE.Box3[], lots: readonly Area[], garages: readonly GarageOutline[] = []) {
  ctx.fillStyle = MAP_COLOURS.outside;
  ctx.fillRect(-EDGE, -EDGE, EDGE * 2, EDGE * 2);
  ctx.fillStyle = MAP_COLOURS.road;
  ctx.fillRect(-CITY_HALF, -CITY_HALF, CITY_HALF * 2, CITY_HALF * 2);
  const half = BLOCK_SIZE / 2;
  for (const i of BLOCK_INDICES) {
    for (const j of BLOCK_INDICES) {
      if (inBallparkBlocks(i, j)) continue;
      const park = i === PARK_BLOCK.i && j === PARK_BLOCK.j;
      const plaza = i === PLAZA_BLOCK.i && j === PLAZA_BLOCK.j;
      ctx.fillStyle = park ? MAP_COLOURS.park : plaza ? MAP_COLOURS.plaza : MAP_COLOURS.pavement;
      ctx.fillRect(blockCenter(i) - half, blockCenter(j) - half, BLOCK_SIZE, BLOCK_SIZE);
    }
  }

  for (const lot of [BALLPARK_LOT, ...lots]) {
    const { x0, x1, z0, z1 } = lot;
    ctx.fillStyle = MAP_COLOURS.pavement;
    ctx.fillRect(x0, z0, x1 - x0, z1 - z0);
    ctx.fillStyle = lot === BALLPARK_LOT ? MAP_COLOURS.grass : MAP_COLOURS.plaza;
    ctx.fillRect(x0 + 2.5, z0 + 2.5, x1 - x0 - 5, z1 - z0 - 5);
  }
  const walls = [...sideWall(-1), ...fenceLine(), ...sideWall(1).reverse()];
  ctx.fillStyle = MAP_COLOURS.grass;
  ctx.beginPath();
  for (const point of walls) ctx.lineTo(HOME.x + point.x, HOME.z + point.y);
  ctx.fill();
  ctx.fillStyle = MAP_COLOURS.dirt;
  ctx.beginPath();
  ctx.arc(HOME.x, HOME.z + MOUND, 29 * INFIELD_SCALE, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = MAP_COLOURS.grass;
  ctx.beginPath();
  ctx.moveTo(HOME.x, HOME.z + BASE_PATH * 0.25);
  ctx.lineTo(HOME.x + BASE_PATH * 0.6, HOME.z + BASE_PATH * 0.85);
  ctx.lineTo(HOME.x, HOME.z + BASE_PATH * 1.3);
  ctx.lineTo(HOME.x - BASE_PATH * 0.6, HOME.z + BASE_PATH * 0.85);
  ctx.fill();
  ctx.strokeStyle = MAP_COLOURS.fence;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const point of walls) ctx.lineTo(HOME.x + point.x, HOME.z + point.y);
  ctx.stroke();

  for (const wall of [false, true]) {
    ctx.fillStyle = wall ? MAP_COLOURS.wall : MAP_COLOURS.building;
    ctx.beginPath();
    for (const box of buildings) {
      if (box.max.y < MIN_BUILDING || box.max.y > WALL_HEIGHT !== wall) continue;
      ctx.rect(box.min.x, box.min.z, box.max.x - box.min.x, box.max.z - box.min.z);
    }
    ctx.fill();
  }
  paintGarages(ctx, garages);
}

/** Open concrete decks with the ramp lane darker and the bays painted, so a garage reads apart from solid buildings. */
function paintGarages(ctx: CanvasRenderingContext2D, garages: readonly GarageOutline[]) {
  const fill = (area: Area) => ctx.fillRect(area.x0, area.z0, area.x1 - area.x0, area.z1 - area.z0);
  for (const { footprint, ramp, lines } of garages) {
    ctx.fillStyle = MAP_COLOURS.garage;
    fill(footprint);
    ctx.fillStyle = MAP_COLOURS.ramp;
    fill(ramp);
    ctx.strokeStyle = MAP_COLOURS.bayLine;
    ctx.lineWidth = 0.25;
    for (const line of lines) ctx.strokeRect(line.x0, line.z0, line.x1 - line.x0, line.z1 - line.z0);
    ctx.strokeStyle = MAP_COLOURS.wall;
    ctx.lineWidth = 0.6;
    ctx.strokeRect(footprint.x0, footprint.z0, footprint.x1 - footprint.x0, footprint.z1 - footprint.z0);
  }
}

/** Draws the city once, from above, for the minimap to crop and turn. */
export function drawCity(buildings: readonly THREE.Box3[], lots: readonly Area[] = [], garages: readonly GarageOutline[] = []): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(EDGE * 2 * PIXELS_PER_METRE);
  canvas.height = canvas.width;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(PIXELS_PER_METRE, PIXELS_PER_METRE);
  ctx.translate(EDGE, EDGE);
  paintCity(ctx, buildings, lots, garages);
  return canvas;
}

/** A round map that turns with the camera, with the player in the middle and N, E, S and W round the rim. */
export class Minimap {
  private city: HTMLCanvasElement;
  private canvas: HTMLCanvasElement | null = null;
  /** What the city map is drawn from, kept for the full-screen map; revision bumps on every redraw. */
  layout: CityLayout;
  /** Small dots for places worth finding, such as the doors of buildings you can go into. */
  pins: readonly { x: number; z: number; color: string }[] = [];
  /** Officers on foot, drawn as flashing dots; police cars flash the same way. */
  officers: readonly { x: number; z: number }[] = [];
  /** Places drawn with their map icon, such as the street race starters; out of range they sit on the rim. */
  icons: readonly MinimapIcon[] = [];
  /** Tow trucks, drawn as amber beacons; working ones out of range sit on the rim. */
  tows: readonly TowMarker[] = [];
  /** Where the police are searching for a player they have lost sight of, drawn as a red circle. */
  search: SearchArea | null = null;

  constructor(buildings: readonly THREE.Box3[], garages: readonly GarageOutline[] = []) {
    this.layout = { buildings: buildings.filter((box) => box.max.y >= MIN_BUILDING), lots: [], garages, revision: 0 };
    this.city = drawCity(this.layout.buildings, [], garages);
  }

  /** Draws the city again, after the ballpark has grown over some of it. */
  redraw(buildings: readonly THREE.Box3[], lots: readonly Area[]) {
    const { garages } = this.layout;
    this.layout = { buildings: buildings.filter((box) => box.max.y >= MIN_BUILDING), lots: [...lots], garages, revision: this.layout.revision + 1 };
    this.city = drawCity(this.layout.buildings, lots, garages);
  }

  attach(canvas: HTMLCanvasElement | null) {
    this.canvas = canvas;
  }

  private drawPins(ctx: CanvasRenderingContext2D, x: number, z: number, range: number, scale: number) {
    const radius = Math.max(2.2, 4 / scale);
    ctx.lineWidth = Math.max(0.6, 1.2 / scale);
    ctx.strokeStyle = '#151614';
    for (const pin of this.pins) {
      if (Math.abs(pin.x - x) > range * 1.5 || Math.abs(pin.z - z) > range * 1.5) continue;
      ctx.fillStyle = pin.color;
      ctx.beginPath();
      ctx.arc(pin.x - x, pin.z - z, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private drawTows(ctx: CanvasRenderingContext2D, x: number, z: number, scale: number, edge: number) {
    const lit = Math.floor(performance.now() / 400) % 2 === 0;
    ctx.strokeStyle = '#151614';
    ctx.lineWidth = Math.max(0.6, 1.2 / scale);
    for (const tow of this.tows) {
      const dx = tow.x - x;
      const dz = tow.z - z;
      const reach = Math.hypot(dx, dz);
      if (reach > edge && !(tow.working && tow.running)) continue;
      const pull = reach > edge ? edge / reach : 1;
      ctx.fillStyle = !tow.running ? '#6b6256' : lit ? '#ffae1a' : '#b8720f';
      ctx.beginPath();
      ctx.arc(dx * pull, dz * pull, Math.max(pull < 1 ? 1.8 : 2.6, (pull < 1 ? 3.4 : 5) / scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private drawIcons(ctx: CanvasRenderingContext2D, x: number, z: number, yaw: number, scale: number, edge: number, size: number) {
    for (const icon of this.icons) {
      const dx = icon.x - x;
      const dz = icon.z - z;
      const reach = Math.hypot(dx, dz);
      const pull = reach > edge ? edge / reach : 1;
      ctx.save();
      ctx.translate(dx * pull, dz * pull);
      ctx.rotate(-yaw);
      ctx.scale(1 / scale, 1 / scale);
      drawPoiIcon(ctx, icon.kind, Math.max(6, size * (pull < 1 ? 0.034 : 0.045)));
      ctx.restore();
    }
  }

  private drawSearch(ctx: CanvasRenderingContext2D, x: number, z: number, scale: number) {
    const search = this.search;
    if (!search) return;
    ctx.save();
    ctx.fillStyle = 'rgb(224 48 42 / 0.14)';
    ctx.strokeStyle = 'rgb(224 87 75 / 0.85)';
    ctx.lineWidth = Math.max(1, 2 / scale);
    ctx.setLineDash([7 / scale, 5 / scale]);
    ctx.beginPath();
    ctx.arc(search.x - x, search.z - z, search.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /** yaw is the camera's, heading is where the player or vehicle faces, range is the metres from center to rim. */
  draw(x: number, z: number, yaw: number, heading: number, range: number, vehicles: readonly Vehicle[], driving: Vehicle | null, route: RouteProgress | null) {
    const canvas = this.canvas;
    if (!canvas) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const size = Math.round(canvas.clientWidth * ratio);
    if (size <= 0) return;
    if (canvas.width !== size) {
      canvas.width = size;
      canvas.height = size;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const radius = size / 2;
    const scale = radius / range;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(radius, radius, radius - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = MAP_COLOURS.outside;
    ctx.fillRect(0, 0, size, size);
    ctx.translate(radius, radius);
    ctx.rotate(yaw);
    ctx.scale(scale, scale);
    ctx.drawImage(this.city, -EDGE - x, -EDGE - z, EDGE * 2, EDGE * 2);
    this.drawSearch(ctx, x, z, scale);
    this.drawPins(ctx, x, z, range, scale);
    if (route) {
      ctx.save();
      ctx.translate(-x, -z);
      traceRoute(ctx, route, Math.max(3, size * 0.028) / scale);
      ctx.restore();
    }

    const siren = Math.floor(performance.now() / 300) % 2 === 0 ? '#e0302a' : '#2f6bff';
    for (const vehicle of vehicles) {
      if (Math.abs(vehicle.x - x) > range * 1.5 || Math.abs(vehicle.z - z) > range * 1.5) continue;
      const police = vehicle.spec.kind === 'police' && !vehicle.wrecked && !vehicle.burning;
      ctx.fillStyle = vehicle === driving ? '#f2c14e' : police ? siren : vehicle.wrecked ? '#2b2724' : vehicle.burning ? '#ff6a1f' : vehicle.paint;
      for (const rect of vehicle.rects) {
        ctx.save();
        ctx.translate(rect.x - x, rect.z - z);
        ctx.rotate(-rect.heading);
        ctx.fillRect(-rect.hx, -rect.hz, rect.hx * 2, rect.hz * 2);
        ctx.restore();
      }
    }

    this.drawTows(ctx, x, z, scale, (range * (radius - size * 0.15)) / radius);
    this.drawIcons(ctx, x, z, yaw, scale, (range * (radius - size * 0.15)) / radius, size);

    ctx.fillStyle = siren;
    ctx.strokeStyle = '#151614';
    ctx.lineWidth = Math.max(0.6, 1.2 / scale);
    for (const officer of this.officers) {
      if (Math.abs(officer.x - x) > range * 1.5 || Math.abs(officer.z - z) > range * 1.5) continue;
      ctx.beginPath();
      ctx.arc(officer.x - x, officer.z - z, Math.max(1.6, 3.2 / scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    const goal = route?.ahead[route.ahead.length - 1];
    if (goal) {
      const dx = goal.x - x;
      const dz = goal.z - z;
      const reach = Math.hypot(dx, dz);
      const edge = (range * (radius - size * 0.15)) / radius;
      const pull = reach > edge ? edge / reach : 1;
      ctx.save();
      ctx.translate(dx * pull, dz * pull);
      ctx.rotate(-yaw);
      ctx.scale(1 / scale, 1 / scale);
      drawPin(ctx, Math.max(6, size * 0.05));
      ctx.restore();
    }

    ctx.rotate(-heading);
    ctx.scale(1 / scale, 1 / scale);
    const arrow = Math.max(7, radius * 0.09);
    ctx.fillStyle = '#f2c14e';
    ctx.strokeStyle = '#151614';
    ctx.lineWidth = Math.max(1.5, arrow * 0.18);
    ctx.beginPath();
    ctx.moveTo(0, arrow);
    ctx.lineTo(arrow * 0.7, -arrow * 0.7);
    ctx.lineTo(0, -arrow * 0.3);
    ctx.lineTo(-arrow * 0.7, -arrow * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = 'rgb(236 235 230 / 0.85)';
    const rim = Math.max(2, size * 0.012);
    ctx.lineWidth = rim;
    ctx.beginPath();
    ctx.arc(radius, radius, radius - rim / 2, 0, Math.PI * 2);
    ctx.stroke();

    const letters: [string, number][] = [
      ['N', 0],
      ['E', Math.PI / 2],
      ['S', Math.PI],
      ['W', -Math.PI / 2],
    ];
    const ring = radius - size * 0.075;
    const font = Math.round(size * 0.085);
    ctx.font = `700 ${font}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [letter, angle] of letters) {
      const turn = angle + yaw;
      const lx = radius + Math.sin(turn) * ring;
      const ly = radius - Math.cos(turn) * ring;
      ctx.fillStyle = 'rgb(21 22 20 / 0.7)';
      ctx.beginPath();
      ctx.arc(lx, ly, font * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = letter === 'N' ? '#e0574b' : '#ecebe6';
      ctx.fillText(letter, lx, ly + 1);
    }
  }
}
