import * as THREE from 'three';
import type { BuildingFrame } from '../../buildings/BuildingFrame.js';
import { bench, ceilingLights, plant } from '../../buildings/decor.js';
import { InteriorBuilder } from '../../buildings/InteriorBuilder.js';
import { interiorGlass, interiorGlow, interiorPaint } from '../../buildings/interiorMaterials.js';
import { SignAtlas, letteredSign } from '../../buildings/SignAtlas.js';
import { HOME } from '../field.js';
import { signTexture } from './canvases.js';
import { CareerBoard } from './CareerBoard.js';
import type { HallExhibit } from './HallExhibit.js';
import type { HallOfFame } from './HallOfFame.js';
import type { ParkBuilder } from './ParkBuilder.js';
import type { StadiumPalette } from './StadiumPalette.js';
import type { StadiumPiece } from './StadiumPiece.js';

type Hall = Extract<StadiumPiece, { kind: 'hall' }>;

const WALL = 0.3;
const DOOR_WIDTH = 2.4;
const DOOR_HEIGHT = 3;
const CEILING = 5.6;

const LEGENDS: [string, string, string][] = [
  ['MIGHTY CASEY', '1888', 'Struck out once. Never again.'],
  ['SLUGGER SAL', '1921 - 1935', 'Broke 714 windows on one street.'],
  ['LEFTY LOU', '1947 - 1960', 'Threw a curve that curved twice.'],
  ['KID COMET', '1968 - 1983', 'Stole second, third and home on one pitch.'],
  ['DOC DINGER', '1990 - 2006', 'Hit one to the moon. It came back signed.'],
  ['BUTTERFINGERS BO', '2009 - 2024', 'Dropped nothing, eventually.'],
];
const NUMBERS = ['1', '7', '13', '99'];

/** The outside of the hall: walls round an open doorway in the middle of the z0 face, a portico, the roof and the sign. */
export function buildHallShell(b: ParkBuilder, piece: Hall, palette: StadiumPalette) {
  const { x0, x1, z0, z1, height } = piece;
  const t = WALL;
  const cx = (x0 + x1) / 2;
  const gap = DOOR_WIDTH / 2;
  const wall = b.paint(palette.wall);
  b.block(wall, x0, x0 + t, 0, height, z0, z1);
  b.block(wall, x1 - t, x1, 0, height, z0, z1);
  b.block(wall, x0 + t, x1 - t, 0, height, z1 - t, z1);
  b.block(wall, x0 + t, cx - gap, 0, height, z0, z0 + t);
  b.block(wall, cx + gap, x1 - t, 0, height, z0, z0 + t);
  b.block(wall, cx - gap, cx + gap, DOOR_HEIGHT, height, z0, z0 + t);
  b.block(wall, x0 + t, x1 - t, CEILING + 0.02, height, z0 + t, z1 - t);
  b.block(b.paint(palette.roof, 0.6), x0 - 0.25, x1 + 0.25, height, height + 0.35, z0 - 0.25, z1 + 0.25, false);
  const trim = palette.glow ? b.glow(palette.glow) : b.paint(palette.trim, 0.6);
  const [y0, y1] = [height - 0.45, height - 0.2];
  b.block(trim, x0 - 0.05, x1 + 0.05, y0, y1, z0 - 0.05, z0, false);
  b.block(trim, x0 - 0.05, x1 + 0.05, y0, y1, z1, z1 + 0.05, false);
  b.block(trim, x0 - 0.05, x0, y0, y1, z0, z1, false);
  b.block(trim, x1, x1 + 0.05, y0, y1, z0, z1, false);
  const glass = b.paint(palette.glass, 0.2, 0.3);
  b.block(glass, x0 - 0.04, x0, 2.6, 4.4, z0 + 1, z1 - 1, false);
  b.block(glass, x1, x1 + 0.04, 2.6, 4.4, z0 + 1, z1 - 1, false);
  b.block(glass, x0 + 1, x1 - 1, 2.6, 4.4, z1, z1 + 0.04, false);
  const column = b.paint(palette.concrete);
  for (const side of [-1, 1]) b.block(column, cx + side * (gap + 0.7), cx + side * (gap + 0.2), 0, DOOR_HEIGHT + 0.4, z0 - 0.5, z0);
  b.block(b.paint(palette.trim, 0.6), cx - gap - 1, cx + gap + 1, DOOR_HEIGHT + 0.3, DOOR_HEIGHT + 0.5, z0 - 1.6, z0, false);
  if (palette.glow) b.block(b.glow(palette.glow), cx - gap - 0.9, cx + gap + 0.9, DOOR_HEIGHT + 0.27, DOOR_HEIGHT + 0.3, z0 - 1.5, z0 - 1.4, false);
  const frame = b.paint('#1e2226', 0.3, 0.3);
  b.block(frame, cx - gap - 0.12, cx - gap, 0, DOOR_HEIGHT + 0.12, z0 - 0.08, z0, false);
  b.block(frame, cx + gap, cx + gap + 0.12, 0, DOOR_HEIGHT + 0.12, z0 - 0.08, z0, false);
  b.block(frame, cx - gap, cx + gap, DOOR_HEIGHT, DOOR_HEIGHT + 0.12, z0 - 0.08, z0, false);
  const face = b.frame(cx, z0 - 0.08, Math.PI);
  b.face(signTexture(piece.sign, palette.board, '#f4f1e8', 'bold 64px sans-serif'), 0, 4.75, 0, 9, 2.25, face);
}

/** The frame of the hall's inside: s along the door face, v in from the doorway, in world space. */
export function hallFrame(piece: Hall): BuildingFrame {
  return {
    x: HOME.x + (piece.x0 + piece.x1) / 2,
    z: HOME.z + piece.z0,
    heading: 0,
    width: piece.x1 - piece.x0,
    depth: piece.z1 - piece.z0,
    base: HOME.y,
    height: piece.height,
  };
}

function plaque(name: string, years: string, line: string) {
  return (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const metal = ctx.createLinearGradient(0, 0, w, h);
    metal.addColorStop(0, '#c99a52');
    metal.addColorStop(1, '#7d5527');
    ctx.fillStyle = metal;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#4a3216';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#5a3d1b';
    ctx.beginPath();
    ctx.arc(w / 2, 82, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c99a52';
    ctx.beginPath();
    ctx.arc(w / 2, 70, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w / 2, 118, 30, 20, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#2b1d0e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = 30;
    ctx.font = `800 ${size}px Georgia, serif`;
    while (size > 16 && ctx.measureText(name).width > w - 36) {
      size -= 2;
      ctx.font = `800 ${size}px Georgia, serif`;
    }
    ctx.fillText(name, w / 2, 164);
    ctx.font = '600 20px Georgia, serif';
    ctx.fillText(years, w / 2, 196);
    ctx.font = 'italic 19px Georgia, serif';
    const words = line.split(' ');
    let text = '';
    let y = 236;
    for (const word of words) {
      const next = text ? `${text} ${word}` : word;
      if (ctx.measureText(next).width > w - 44 && text) {
        ctx.fillText(text, w / 2, y);
        text = word;
        y += 26;
      } else text = next;
    }
    if (text) ctx.fillText(text, w / 2, y);
  };
}

function jerseyNumber(number: string, ink: string) {
  return (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(h * 0.78)}px system-ui, sans-serif`;
    ctx.fillText(number, w / 2, h / 2 + 8);
  };
}

function batGeometry(): THREE.LatheGeometry {
  const profile = [
    [0, 0],
    [0.17, 0],
    [0.18, 0.06],
    [0.11, 0.14],
    [0.09, 0.24],
    [0.09, 1.3],
    [0.16, 2.3],
    [0.25, 3.2],
    [0.28, 3.9],
    [0.27, 4.2],
    [0.17, 4.36],
    [0, 4.4],
  ];
  return new THREE.LatheGeometry(profile.map(([r = 0, y = 0]) => new THREE.Vector2(r, y)), 20);
}

function cupGeometry(): THREE.LatheGeometry {
  const profile = [
    [0, 0],
    [0.12, 0],
    [0.12, 0.04],
    [0.05, 0.07],
    [0.035, 0.13],
    [0.035, 0.2],
    [0.07, 0.25],
    [0.15, 0.32],
    [0.17, 0.44],
    [0.16, 0.5],
    [0.13, 0.49],
    [0, 0.45],
  ];
  return new THREE.LatheGeometry(profile.map(([r = 0, y = 0]) => new THREE.Vector2(r, y)), 16);
}

/** The classic baseball seam, a closed curve on a ball of the given radius. */
function seamGeometry(radius: number): THREE.TubeGeometry {
  const points: THREE.Vector3[] = [];
  for (let n = 0; n < 96; n++) {
    const t = (n / 96) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(t) + 0.3 * Math.cos(3 * t), Math.sin(t) - 0.3 * Math.sin(3 * t), 1.1 * Math.sin(2 * t)).setLength(radius));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 160, radius * 0.035, 5, true);
}

/**
 * The inside of the hall, built like the city's interiors: self-lit paint, no shadows, merged on bake. Plaques of the
 * greats down the left wall, a trophy case down the right, retired jerseys either side of a red carpet, a giant bat and
 * ball behind a rope and the player's own career board on the back wall.
 */
export function buildHallInterior(piece: Hall, palette: StadiumPalette): HallOfFame {
  const frame = hallFrame(piece);
  const builder = new InteriorBuilder(frame);
  const base = frame.base;
  const y = (h: number) => base + h;
  const half = frame.width / 2 - WALL;
  const front = WALL;
  const back = frame.depth - WALL;
  const gap = DOOR_WIDTH / 2;
  const cream = interiorPaint('#efe7d6');
  const wood = interiorPaint('#5b3a22', 0.6);
  const gold = interiorPaint('#e0b442', 0.3, 0.8, 0.3);
  const team = interiorPaint(palette.seat, 0.7);
  const trim = interiorPaint(palette.trim, 0.6);
  const white = interiorPaint('#f4f2ec', 0.7);
  const glow = palette.glow ? interiorGlow(palette.glow) : null;
  const labels = new SignAtlas(6);
  const plaques = new SignAtlas(LEGENDS.length, 256, 320);
  const numbers = new SignAtlas(NUMBERS.length, 256, 256);
  const sign = (atlas: SignAtlas, w: number, h: number, paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, s: number, at: number, v: number, heading: number) => {
    const mesh = atlas.sign(w, h, paint);
    if (mesh) builder.place(mesh, s, y(at), v, heading);
  };

  builder.block(interiorPaint('#e6e0d2', 0.35), -half, half, y(0.005), y(0.03), front, back, false);
  builder.block(interiorPaint('#8c1c24', 0.95), -1, 1, y(0.03), y(0.045), front, 6.4, false);
  builder.block(cream, -half, half, y(CEILING), y(CEILING + 0.02), front, back, false);
  const lining = (material: THREE.Material, bottom: number, top: number, inset: number, depth: number) => {
    builder.block(material, -half + inset, -half + inset + depth, y(bottom), y(top), front, back, false);
    builder.block(material, half - inset - depth, half - inset, y(bottom), y(top), front, back, false);
    builder.block(material, -half, half, y(bottom), y(top), back - inset - depth, back - inset, false);
    builder.block(material, -half, -gap, y(bottom), y(top), front + inset, front + inset + depth, false);
    builder.block(material, gap, half, y(bottom), y(top), front + inset, front + inset + depth, false);
  };
  lining(cream, 0.03, CEILING, 0, 0.02);
  builder.block(cream, -gap, gap, y(DOOR_HEIGHT), y(CEILING), front, front + 0.02, false);
  lining(wood, 0.03, 1.1, 0.02, 0.04);
  if (glow) lining(glow, CEILING - 0.12, CEILING - 0.08, 0.02, 0.03);
  for (const s of [-4.5, 4.5]) ceilingLights(builder, s, front, back, y(CEILING));
  ceilingLights(builder, 0, front + 3, back, y(CEILING), 3);

  const pennant = new THREE.Shape([new THREE.Vector2(-0.35, 0), new THREE.Vector2(0.35, 0), new THREE.Vector2(0, -0.9)]);
  for (let n = 0; n < 10; n++) {
    const v = front + 0.6 + n * ((back - front - 1.2) / 9);
    const material = n % 2 === 0 ? team : trim;
    for (const side of [-1, 1]) builder.place(new THREE.Mesh(new THREE.ShapeGeometry(pennant), material), side * (half - 0.07), y(CEILING - 0.25), v, -side * (Math.PI / 2));
  }

  const banner = 2.2;
  builder.block(trim, -2.3, 2.3, y(4.1), y(5.3), banner, banner + 0.06, false);
  for (const s of [-2, 2]) builder.block(gold, s - 0.02, s + 0.02, y(5.3), y(CEILING), banner + 0.01, banner + 0.05, false);
  sign(labels, 4.4, 1.1, letteredSign('Welcome to the Hall of Fame', palette.board, '#f4f1e8'), 0, 4.7, banner - 0.01, Math.PI);
  sign(labels, 4.4, 1.1, letteredSign('Hall of Fame', palette.board, '#f1c75b'), 0, 4.85, back - 0.07, Math.PI);

  LEGENDS.forEach(([name, years, line], n) => {
    const v = 2 + n * 1.38;
    builder.block(wood, -half + 0.06, -half + 0.12, y(1.45), y(2.65), v - 0.48, v + 0.48, false);
    builder.block(interiorGlow('#fff6e0'), -half + 0.06, -half + 0.26, y(2.75), y(2.8), v - 0.25, v + 0.25, false);
    sign(plaques, 0.8, 1, plaque(name, years, line), -half + 0.13, 2.05, v, Math.PI / 2);
  });
  sign(labels, 3.2, 0.8, letteredSign('Legends of the game', palette.board, '#f1c75b'), -half + 0.07, 3.6, 5.45, Math.PI / 2);

  const caseS = [half - 1.2, half - 0.06] as const;
  const [c0, c1] = caseS;
  builder.block(wood, c0, c1, y(0.03), y(0.9), 2.2, 8.2, false);
  builder.block(interiorGlass(), c0, c1, y(0.9), y(2.4), 2.2, 8.2, false);
  builder.block(wood, c0 - 0.05, c1, y(2.4), y(2.52), 2.15, 8.25, false);
  builder.block(interiorGlow('#fff6e0'), c0 + 0.1, c1 - 0.1, y(2.36), y(2.38), 2.3, 8.1, false);
  for (const [v0, v1] of [
    [2.25, 4.7],
    [5.9, 8.15],
  ] as const) builder.block(interiorGlass(), c0 + 0.05, c1 - 0.05, y(1.62), y(1.65), v0, v1, false);
  builder.solid(c0, c1, y(0), y(2.52), 2.2, 8.2);
  const cup = cupGeometry();
  const caseMid = (c0 + c1) / 2;
  for (const [v, size] of [
    [2.9, 0.8],
    [4.1, 0.9],
    [5.3, 1.6],
    [6.5, 0.9],
    [7.6, 0.8],
  ] as const) {
    builder.place(new THREE.Mesh(cup, gold), caseMid, y(0.9), v).scale.setScalar(size);
    if (size < 1) continue;
    for (const side of [-1, 1]) builder.place(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 12), gold), caseMid, y(0.9 + 0.58), v + side * 0.27, Math.PI / 2);
  }
  const ball = new THREE.SphereGeometry(0.08, 12, 8);
  for (const v of [2.7, 3.5, 4.3, 7.7]) {
    builder.place(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.05, 10), gold), caseMid, y(1.675), v);
    builder.place(new THREE.Mesh(ball, white), caseMid, y(1.78), v);
  }
  const bat = batGeometry();
  const mini = builder.place(new THREE.Mesh(bat, interiorPaint('#c9955a', 0.6)), caseMid, y(1.71), 6.2);
  mini.scale.setScalar(0.2);
  mini.rotation.x = Math.PI / 2;
  sign(labels, 3.2, 0.8, letteredSign('Trophies', palette.board, '#f1c75b'), half - 0.07, 3.3, 5.2, -Math.PI / 2);

  NUMBERS.forEach((number, n) => {
    const side = n % 2 === 0 ? -1 : 1;
    const s = side * 2.9;
    const v = n < 2 ? 2.8 : 4.8;
    const facing = -side;
    const [body, sleeves] = n === 1 || n === 2 ? [team, white] : [white, team];
    builder.block(white, s - 0.45, s + 0.45, y(0), y(0.9), v - 0.45, v + 0.45);
    builder.block(gold, s - 0.47, s + 0.47, y(0.9), y(0.94), v - 0.47, v + 0.47, false);
    if (glow) builder.block(glow, s - 0.46, s + 0.46, y(0.06), y(0.1), v - 0.46, v + 0.46, false);
    builder.block(gold, s - 0.03, s + 0.03, y(0.94), y(1.5), v - 0.03, v + 0.03, false);
    builder.block(body, s - 0.1, s + 0.1, y(1.45), y(2.2), v - 0.3, v + 0.3, false);
    builder.block(trim, s - 0.11, s + 0.11, y(2.14), y(2.2), v - 0.12, v + 0.12, false);
    for (const arm of [-1, 1]) builder.block(sleeves, s - 0.09, s + 0.09, y(1.92), y(2.17), v + arm * 0.3, v + arm * 0.52, false);
    const ink = body === white ? palette.seat : '#f4f2ec';
    sign(numbers, 0.34, 0.34, jerseyNumber(number, ink), s + facing * 0.105, 1.8, v, facing > 0 ? Math.PI / 2 : -Math.PI / 2);
  });

  const batAt = { s: -5.6, v: 7.6 };
  const plinth = interiorPaint('#3a3d42', 0.5, 0.3);
  builder.place(new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.5, 24), plinth), batAt.s, y(0.25), batAt.v);
  builder.place(new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.03, 6, 32), glow ?? gold), batAt.s, y(0.5), batAt.v).rotation.x = Math.PI / 2;
  builder.place(new THREE.Mesh(bat, interiorPaint('#c9955a', 0.6)), batAt.s, y(0.5), batAt.v);
  builder.place(new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.03, 6, 20), gold), batAt.s, y(2.85), batAt.v).rotation.x = Math.PI / 2;
  builder.solid(batAt.s - 1.1, batAt.s + 1.1, y(0), y(0.5), batAt.v - 1.1, batAt.v + 1.1);
  builder.solid(batAt.s - 0.3, batAt.s + 0.3, y(0.5), y(4.9), batAt.v - 0.3, batAt.v + 0.3);
  const ballAt = { s: -3.6, v: 8.5, r: 0.7 };
  builder.place(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.32, 16), gold), ballAt.s, y(0.16), ballAt.v);
  builder.place(new THREE.Mesh(new THREE.SphereGeometry(ballAt.r, 32, 20), white), ballAt.s, y(0.3 + ballAt.r), ballAt.v);
  const seam = builder.place(new THREE.Mesh(seamGeometry(ballAt.r * 1.005), interiorPaint('#c0392b', 0.8)), ballAt.s, y(0.3 + ballAt.r), ballAt.v);
  seam.rotation.set(0.5, 0, 0.3);
  builder.solid(ballAt.s - ballAt.r, ballAt.s + ballAt.r, y(0), y(0.3 + ballAt.r * 2), ballAt.v - ballAt.r, ballAt.v + ballAt.r);
  sign(labels, 3.2, 0.8, letteredSign('The Giant Bat', palette.board, '#f1c75b'), -4.9, 5, back - 0.07, Math.PI);

  const rope = interiorPaint('#8c1c24', 0.9);
  const [r0, r1, rFront, rBack] = [-7, -2.4, 5.9, back - 0.25];
  const posts: [number, number][] = [
    [r0, rFront],
    [(r0 + r1) / 2, rFront],
    [r1, rFront],
    [r0, (rFront + rBack) / 2],
    [r1, (rFront + rBack) / 2],
    [r0, rBack],
    [r1, rBack],
  ];
  for (const [s, v] of posts) {
    builder.place(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 12), gold), s, y(0.05), v);
    builder.place(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 8), gold), s, y(0.5), v);
    builder.place(new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 6), gold), s, y(0.98), v);
  }
  builder.block(rope, r0, r1, y(0.8), y(0.86), rFront - 0.03, rFront + 0.03, false);
  for (const s of [r0, r1]) builder.block(rope, s - 0.03, s + 0.03, y(0.8), y(0.86), rFront, rBack, false);
  builder.solid(r0 - 0.05, r1 + 0.05, y(0), y(1), rFront - 0.05, rFront + 0.05);
  for (const s of [r0, r1]) builder.solid(s - 0.05, s + 0.05, y(0), y(1), rFront, back);

  const board = new CareerBoard(4.4, 2.6, palette.board, '#f1c75b');
  builder.block(wood, -2.35, 2.35, y(1.25), y(4.05), back - 0.14, back - 0.02, false);
  if (glow) builder.block(glow, -2.4, 2.4, y(1.2), y(1.25), back - 0.16, back - 0.02, false);
  builder.place(board.mesh, 0, y(2.65), back - 0.15, Math.PI);
  bench(builder, 0, 7.4, base, true);
  for (const [s, v] of [
    [-half + 0.5, front + 0.6],
    [half - 0.5, front + 0.6],
    [half - 0.5, back - 0.6],
  ] as const) plant(builder, s, v, base);

  const exhibits: HallExhibit[] = [
    { s0: -2.4, s1: 2.4, v0: 6.2, v1: back, caption: 'Your career so far. It keeps count as you play' },
    { s0: r0 - 0.3, s1: r1 + 0.6, v0: rFront - 0.6, v1: back, caption: 'The Giant Bat and Ball: carved from one redwood and never swung' },
    { s0: c0 - 1.2, s1: half, v0: 1.8, v1: 8.6, caption: 'The trophy case: every title this park has won, and a few it borrowed' },
    { s0: -4, s1: -1.6, v0: 1.8, v1: 5.8, caption: 'Retired numbers, hung up for good' },
    { s0: 1.6, s1: 4, v0: 1.8, v1: 5.8, caption: 'Retired numbers, hung up for good' },
    { s0: -half, s1: r0 - 0.3, v0: 1.2, v1: back, caption: 'Plaques of the greats. Your name could be next' },
    { s0: -2, s1: 2, v0: 0, v1: 2, caption: 'The Hall of Fame. Have a look round' },
  ];
  return { frame, builder, exhibits, board, atlases: [labels, plaques, numbers] };
}
