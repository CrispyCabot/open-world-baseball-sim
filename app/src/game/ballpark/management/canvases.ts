import * as THREE from 'three';
import type { PracticeGameHud } from '../../practiceGame/PracticeGameHud.js';
import type { ScoreboardStyle } from './StadiumPiece.js';

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A painted sign: one line of text centered on a coloured panel with a thin border. */
export function signTexture(text: string, background: string, ink: string, font: string): THREE.CanvasTexture {
  return canvasTexture(512, 128, (ctx) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = ink;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 68, 470);
  });
}

const HEAVY = '"Arial Black", "Arial Bold", Arial, Helvetica, sans-serif';
const AMBER = '#ffd23f';
const HOLOGRAM_INK = '#effeff';

function heavy(size: number): string {
  return `900 ${size}px ${HEAVY}`;
}

/** A made-up line score for a board between games: inning numbers when there is room, then GUEST and HOME rows `gap` apart below `top`. */
function lineScore(ctx: CanvasRenderingContext2D, top: number, gap: number, size: number, header: boolean, ink: string, digits: string) {
  ctx.font = heavy(size);
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  if (header) for (let inning = 1; inning <= 9; inning++) ctx.fillText(String(inning), 150 + inning * 34, top);
  ctx.textAlign = 'left';
  ctx.fillText('GUEST', 20, top + gap, 140);
  ctx.fillText('HOME', 20, top + gap * 2, 140);
  ctx.fillStyle = digits;
  ctx.textAlign = 'center';
  for (let inning = 1; inning <= 9; inning++) {
    ctx.fillText(inning < 6 ? String(inning % 3 === 0 ? 1 : 0) : '-', 150 + inning * 34, top + gap);
    ctx.fillText(inning < 6 ? String(inning === 2 ? 2 : 0) : '-', 150 + inning * 34, top + gap * 2);
  }
}

/** The opaque base of a screen: the board colour, then the screen gradient, scan lines and a glowing rim for a hologram. */
function screenBase(ctx: CanvasRenderingContext2D, hologram: boolean, background: string, accent: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = screenGradient(ctx, hologram);
  ctx.fillRect(x, y, w, h);
  if (!hologram) return;
  ctx.fillStyle = 'rgba(120, 245, 255, 0.07)';
  for (let line = y; line < y + h; line += 4) ctx.fillRect(x, line, w, 1);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
}

/** The face of a scoreboard for its style when no game is on: a hand-painted board up to a holographic panel. */
export function paintScoreboard(ctx: CanvasRenderingContext2D, style: ScoreboardStyle, background: string, accent: string) {
  const hologram = style === 'hologram';
  ctx.clearRect(0, 0, 512, 256);
  ctx.textBaseline = 'alphabetic';
  if (style === 'simple' || style === 'proper') {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#f2efe6';
    ctx.font = heavy(38);
    ctx.textAlign = 'center';
    ctx.fillText(style === 'simple' ? 'HOME   GUEST' : 'BALLPARK', 256, 52);
    if (style === 'proper') lineScore(ctx, 112, 50, 30, true, '#f2efe6', '#f2c14e');
    else {
      ctx.font = heavy(96);
      ctx.fillStyle = '#f2c14e';
      ctx.fillText('2     1', 256, 170);
      ctx.font = heavy(28);
      ctx.fillStyle = '#f2efe6';
      ctx.fillText('INNING 6   OUTS 1', 256, 230);
    }
    return;
  }
  screenBase(ctx, hologram, background, accent, 12, 12, 488, 150);
  ctx.fillStyle = hologram ? HOLOGRAM_INK : '#ffffff';
  ctx.font = heavy(style === 'video' ? 52 : 58);
  ctx.textAlign = 'center';
  ctx.fillText(hologram ? 'SPACE LEAGUE' : 'HOME RUN!', 256, 108, 470);
  ctx.fillStyle = accent;
  ctx.fillRect(12, 172, 488, 6);
  lineScore(ctx, 170, 38, 28, false, hologram ? HOLOGRAM_INK : '#ffffff', hologram ? accent : AMBER);
}

function screenGradient(ctx: CanvasRenderingContext2D, hologram: boolean): CanvasGradient {
  const gradient = ctx.createLinearGradient(0, 0, 512, 256);
  gradient.addColorStop(0, hologram ? '#0b3550' : '#123a6b');
  gradient.addColorStop(1, hologram ? '#24104f' : '#0a1a33');
  return gradient;
}

function countLights(ctx: CanvasRenderingContext2D, label: string, x: number, y: number, lit: number, of: number, ink: string, on: string) {
  ctx.fillStyle = ink;
  ctx.font = heavy(30);
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 11);
  for (let n = 0; n < of; n++) {
    ctx.beginPath();
    ctx.arc(x + 42 + n * 28, y, 12, 0, Math.PI * 2);
    ctx.fillStyle = n < lit ? on : 'rgba(255, 255, 255, 0.14)';
    ctx.fill();
  }
}

/** A practice game's live score on a scoreboard of any style: the line score by inning with runs and hits, then the count, outs and half inning. */
export function paintGameScoreboard(ctx: CanvasRenderingContext2D, style: ScoreboardStyle, background: string, accent: string, game: PracticeGameHud) {
  const hologram = style === 'hologram';
  const screen = style !== 'simple' && style !== 'proper';
  const ink = hologram ? HOLOGRAM_INK : screen ? '#ffffff' : '#f2efe6';
  const digits = hologram ? accent : screen ? AMBER : '#f2c14e';
  ctx.clearRect(0, 0, 512, 256);
  ctx.textBaseline = 'alphabetic';
  if (screen) screenBase(ctx, hologram, background, accent, 8, 8, 496, 240);
  else {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 512, 256);
  }
  const long = game.away.innings.length > 3;
  const columns = game.away.innings.map((_, inning) => (long ? 150 + inning * 36 : 172 + inning * 60));
  const runsX = long ? 418 : 380;
  const hitsX = long ? 474 : 456;
  const digitsFont = heavy(long ? 34 : 46);
  ctx.textAlign = 'center';
  ctx.font = heavy(long ? 22 : 28);
  ctx.fillStyle = ink;
  columns.forEach((x, inning) => ctx.fillText(String(game.firstInning + inning), x, 44));
  ctx.fillText('R', runsX, 44);
  ctx.fillText('H', hitsX, 44);
  [game.away, game.home].forEach((team, row) => {
    const y = 98 + row * 52;
    if (team.batting) {
      ctx.fillStyle = digits;
      ctx.beginPath();
      ctx.arc(22, y - 14, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.font = heavy(34);
    ctx.fillStyle = ink;
    ctx.fillText(team.name, 36, y, (columns[0] ?? 150) - 56);
    ctx.textAlign = 'center';
    ctx.font = digitsFont;
    ctx.fillStyle = digits;
    team.innings.forEach((runs, inning) => ctx.fillText(runs === null ? '' : String(runs), columns[inning] ?? 0, y));
    ctx.fillText(String(team.runs), runsX, y);
    ctx.fillText(String(team.hits), hitsX, y);
  });
  ctx.fillStyle = screen ? accent : ink;
  ctx.fillRect(16, 170, 480, 4);
  if (game.final) {
    ctx.textAlign = 'center';
    ctx.font = heavy(44);
    ctx.fillStyle = ink;
    ctx.fillText('FINAL', 256, 226);
    return;
  }
  countLights(ctx, 'B', 22, 212, game.balls, 3, ink, '#4cd964');
  countLights(ctx, 'S', 162, 212, game.strikes, 2, ink, '#ffd60a');
  countLights(ctx, 'O', 272, 212, game.outs, 2, ink, '#ff453a');
  ctx.textAlign = 'right';
  ctx.font = heavy(32);
  ctx.fillStyle = ink;
  ctx.fillText(`${game.top ? 'TOP' : 'BOT'} ${game.inning}`, 494, 224, 130);
}

/** A soft round glow for lamp halos, white in the middle and clear at the edge. */
export function haloTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255, 252, 235, 1)');
    gradient.addColorStop(0.25, 'rgba(255, 240, 200, 0.6)');
    gradient.addColorStop(1, 'rgba(255, 230, 180, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
}

/** Parking bays painted on asphalt, one tile 5 m wide and 12 m deep. */
export function parkingTexture(): THREE.CanvasTexture {
  const texture = canvasTexture(64, 128, (ctx) => {
    ctx.fillStyle = '#3d4044';
    ctx.fillRect(0, 0, 64, 128);
    ctx.fillStyle = '#e8e4d6';
    ctx.fillRect(0, 0, 3, 100);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** A plot sale sign: what it is, its price and what it is needed for, in the colour of its state. */
export function plotSignTexture(canvas: HTMLCanvasElement, lines: [string, string, string, string], tone: string) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#f4f1e8';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, canvas.width, 70);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(lines[0], canvas.width / 2, 38, canvas.width - 30);
  ctx.fillStyle = '#1d1f1c';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(lines[1], canvas.width / 2, 108, canvas.width - 30);
  ctx.font = 'bold 50px sans-serif';
  ctx.fillText(lines[2], canvas.width / 2, 164, canvas.width - 30);
  ctx.font = '30px sans-serif';
  ctx.fillStyle = tone;
  ctx.fillText(lines[3], canvas.width / 2, 222, canvas.width - 30);
}

/** One diamond of chain-link wire on a clear background, to repeat across a fence panel. */
export function chainLinkTexture(): THREE.CanvasTexture {
  const texture = canvasTexture(64, 64, (ctx) => {
    ctx.strokeStyle = 'rgba(205, 210, 214, 1)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.lineTo(68, 68);
    ctx.moveTo(68, -4);
    ctx.lineTo(-4, 68);
    ctx.stroke();
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Signs stacked in one texture, a 512 by 128 row each from the top, so many signs share one material. */
export function signAtlas(texts: string[], background: string, ink: string, font: string): THREE.CanvasTexture {
  return canvasTexture(512, 128 * Math.max(1, texts.length), (ctx) => {
    texts.forEach((text, row) => {
      const top = row * 128;
      ctx.fillStyle = background;
      ctx.fillRect(0, top, 512, 128);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 6;
      ctx.strokeRect(8, top + 8, 496, 112);
      ctx.fillStyle = ink;
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 256, top + 68, 470);
    });
  });
}
