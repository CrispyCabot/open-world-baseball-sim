import * as THREE from 'three';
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

/** A painted sign: one line of text centred on a coloured panel with a thin border. */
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

function lineScore(ctx: CanvasRenderingContext2D, top: number, ink: string, digits: string) {
  ctx.font = 'bold 34px monospace';
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  for (let inning = 1; inning <= 9; inning++) ctx.fillText(String(inning), 150 + inning * 34, top);
  ctx.textAlign = 'left';
  ctx.fillText('GUEST', 24, top + 52);
  ctx.fillText('HOME', 24, top + 100);
  ctx.fillStyle = digits;
  ctx.textAlign = 'center';
  for (let inning = 1; inning <= 9; inning++) {
    ctx.fillText(inning < 6 ? String(inning % 3 === 0 ? 1 : 0) : '-', 150 + inning * 34, top + 52);
    ctx.fillText(inning < 6 ? String(inning === 2 ? 2 : 0) : '-', 150 + inning * 34, top + 100);
  }
}

/** The face of a scoreboard for its style: a hand-painted board up to a holographic panel. */
export function scoreboardTexture(style: ScoreboardStyle, background: string, accent: string): THREE.CanvasTexture {
  return canvasTexture(512, 256, (ctx) => {
    const hologram = style === 'hologram';
    ctx.fillStyle = hologram ? 'rgba(20, 60, 90, 0.35)' : background;
    ctx.fillRect(0, 0, 512, 256);
    if (style === 'simple' || style === 'proper') {
      ctx.fillStyle = '#f2efe6';
      ctx.font = 'bold 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(style === 'simple' ? 'HOME   GUEST' : 'BALLPARK', 256, 52);
      if (style === 'proper') lineScore(ctx, 112, '#f2efe6', '#f2c14e');
      else {
        ctx.font = 'bold 96px monospace';
        ctx.fillStyle = '#f2c14e';
        ctx.fillText('2     1', 256, 170);
        ctx.font = '30px sans-serif';
        ctx.fillStyle = '#f2efe6';
        ctx.fillText('INNING 6   OUTS 1', 256, 230);
      }
      return;
    }
    const gradient = ctx.createLinearGradient(0, 0, 512, 256);
    gradient.addColorStop(0, hologram ? 'rgba(56, 240, 255, 0.5)' : '#123a6b');
    gradient.addColorStop(1, hologram ? 'rgba(160, 90, 255, 0.45)' : '#0a1a33');
    ctx.fillStyle = gradient;
    ctx.fillRect(12, 12, 488, 150);
    ctx.fillStyle = hologram ? '#e8fdff' : '#ffffff';
    ctx.font = style === 'video' ? 'bold 54px sans-serif' : 'bold 62px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(hologram ? 'SPACE LEAGUE' : 'HOME RUN!', 256, 108);
    ctx.fillStyle = accent;
    ctx.fillRect(12, 172, 488, 6);
    lineScore(ctx, 196, hologram ? '#bff9ff' : '#d8dde6', accent);
  });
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
