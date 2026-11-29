import type * as THREE from 'three';
import type { Area } from './Area.js';
import { BASE_PATH, HOME, MOUND, fenceLine, sideWall } from './ballpark/field.js';
import { BALLPARK_LOT, BLOCK_INDICES, BLOCK_SIZE, CITY_HALF, PARK_BLOCK, PLAZA_BLOCK, blockCenter, inBallparkBlocks } from './layout.js';
import type { Vehicle } from './vehicles/Vehicle.js';

const PIXELS_PER_METRE = 3;
const EDGE = CITY_HALF + 12;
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
};

/** Draws the city once, from above, for the minimap to crop and turn. */
export function drawCity(buildings: readonly THREE.Box3[], lots: readonly Area[] = []): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(EDGE * 2 * PIXELS_PER_METRE);
  canvas.height = canvas.width;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(PIXELS_PER_METRE, PIXELS_PER_METRE);
  ctx.translate(EDGE, EDGE);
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
  ctx.arc(HOME.x, HOME.z + MOUND, 29, 0, Math.PI * 2);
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

  for (const box of buildings) {
    if (box.max.y < 2.5) continue;
    ctx.fillStyle = box.max.y > 60 ? MAP_COLOURS.wall : MAP_COLOURS.building;
    ctx.fillRect(box.min.x, box.min.z, box.max.x - box.min.x, box.max.z - box.min.z);
  }
  return canvas;
}

/** A round map that turns with the camera, with the player in the middle and N, E, S and W round the rim. */
export class Minimap {
  private city: HTMLCanvasElement;
  private canvas: HTMLCanvasElement | null = null;
  /** A route to follow and where it ends, drawn over the streets. */
  guide: { route: readonly THREE.Vector2[]; target: THREE.Vector2 } | null = null;
  /** Small dots for places worth finding, such as the doors of buildings you can go into. */
  pins: readonly { x: number; z: number; color: string }[] = [];

  constructor(buildings: readonly THREE.Box3[]) {
    this.city = drawCity(buildings);
  }

  /** Draws the city again, after the ballpark has grown over some of it. */
  redraw(buildings: readonly THREE.Box3[], lots: readonly Area[]) {
    this.city = drawCity(buildings, lots);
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

  /** The route as a thick blue line, a pin at its end, and a marker on the rim pointing to it when it is off the map. */
  private drawGuide(ctx: CanvasRenderingContext2D, x: number, z: number, range: number, scale: number) {
    const guide = this.guide;
    if (!guide) return;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3fa9f5';
    ctx.lineWidth = Math.max(3, 5 / scale);
    ctx.beginPath();
    guide.route.forEach((point, index) => (index === 0 ? ctx.moveTo(point.x - x, point.y - z) : ctx.lineTo(point.x - x, point.y - z)));
    ctx.lineTo(guide.target.x - x, guide.target.y - z);
    ctx.stroke();
    const dx = guide.target.x - x;
    const dz = guide.target.y - z;
    const distance = Math.hypot(dx, dz);
    const limit = range * 0.86;
    const at = distance > limit ? limit / distance : 1;
    ctx.fillStyle = '#e0574b';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, 2 / scale);
    ctx.beginPath();
    ctx.arc(dx * at, dz * at, Math.max(4, 7 / scale), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /** yaw is the camera's, heading is where the player or vehicle faces, range is the metres from centre to rim. */
  draw(x: number, z: number, yaw: number, heading: number, range: number, vehicles: readonly Vehicle[], driving: Vehicle | null) {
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
    this.drawPins(ctx, x, z, range, scale);
    this.drawGuide(ctx, x, z, range, scale);

    for (const vehicle of vehicles) {
      if (Math.abs(vehicle.x - x) > range * 1.5 || Math.abs(vehicle.z - z) > range * 1.5) continue;
      ctx.fillStyle = vehicle === driving ? '#f2c14e' : vehicle.wrecked ? '#2b2724' : vehicle.burning ? '#ff6a1f' : vehicle.paint;
      for (const rect of vehicle.rects) {
        ctx.save();
        ctx.translate(rect.x - x, rect.z - z);
        ctx.rotate(-rect.heading);
        ctx.fillRect(-rect.hx, -rect.hz, rect.hx * 2, rect.hz * 2);
        ctx.restore();
      }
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
