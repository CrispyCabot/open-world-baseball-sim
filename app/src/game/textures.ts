import * as THREE from 'three';
import { between, createRandom } from './random.js';

export const FACADE_BAYS = 4;

function canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D) => void, color = true): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function speckle(ctx: CanvasRenderingContext2D, size: number, count: number, seed: number, alpha: number) {
  const random = createRandom(seed);
  for (let i = 0; i < count; i++) {
    const shade = Math.floor(random() * 255);
    ctx.fillStyle = `rgba(${shade},${shade},${shade},${alpha})`;
    ctx.fillRect(random() * size, random() * size, between(random, 1, 3), between(random, 1, 3));
  }
}

export function facadeTextures(wall: string, frame: string, seed: number) {
  const bay = 64;
  const size = bay * FACADE_BAYS;
  const random = createRandom(seed);
  const lit = Array.from({ length: FACADE_BAYS * FACADE_BAYS }, () => random() < 0.45);

  const map = canvasTexture(size, (ctx) => {
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, size, size);
    speckle(ctx, size, 1800, seed, 0.06);
    for (let row = 0; row < FACADE_BAYS; row++) {
      for (let col = 0; col < FACADE_BAYS; col++) {
        const x = col * bay;
        const y = row * bay;
        ctx.fillStyle = frame;
        ctx.fillRect(x + 10, y + 12, 44, 40);
        const glass = ctx.createLinearGradient(x, y + 14, x + 40, y + 50);
        glass.addColorStop(0, '#5d7487');
        glass.addColorStop(1, '#25313d');
        ctx.fillStyle = glass;
        ctx.fillRect(x + 13, y + 15, 38, 34);
        ctx.fillStyle = frame;
        ctx.fillRect(x + 31, y + 15, 2, 34);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(x + 6, y + 52, 52, 3);
      }
    }
  });

  const emissive = canvasTexture(size, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, size, size);
    lit.forEach((on, i) => {
      if (!on) return;
      const x = (i % FACADE_BAYS) * bay;
      const y = Math.floor(i / FACADE_BAYS) * bay;
      ctx.fillStyle = i % 3 === 0 ? '#ffd9a0' : '#ffeccc';
      ctx.fillRect(x + 13, y + 15, 38, 34);
    });
  });

  return { map, emissive };
}

export function asphaltTexture(): THREE.CanvasTexture {
  return canvasTexture(256, (ctx) => {
    ctx.fillStyle = '#3d4044';
    ctx.fillRect(0, 0, 256, 256);
    speckle(ctx, 256, 5000, 7, 0.1);
  });
}

export function pavementTexture(): THREE.CanvasTexture {
  return canvasTexture(128, (ctx) => {
    ctx.fillStyle = '#b4afa4';
    ctx.fillRect(0, 0, 128, 128);
    speckle(ctx, 128, 900, 11, 0.08);
    ctx.strokeStyle = 'rgba(70,65,58,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 128; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 128);
      ctx.moveTo(0, i);
      ctx.lineTo(128, i);
      ctx.stroke();
    }
  });
}

export function grassTexture(): THREE.CanvasTexture {
  return canvasTexture(256, (ctx) => {
    ctx.fillStyle = '#5f8f45';
    ctx.fillRect(0, 0, 256, 256);
    const random = createRandom(23);
    for (let i = 0; i < 6000; i++) {
      const g = Math.floor(between(random, 110, 170));
      ctx.fillStyle = `rgba(${g - 50},${g},${g - 80},0.35)`;
      ctx.fillRect(random() * 256, random() * 256, 1, between(random, 2, 5));
    }
  });
}

export function crateTexture(): THREE.CanvasTexture {
  return canvasTexture(128, (ctx) => {
    ctx.fillStyle = '#a77b4f';
    ctx.fillRect(0, 0, 128, 128);
    speckle(ctx, 128, 700, 31, 0.1);
    ctx.strokeStyle = '#6e4e30';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 118);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(118, 118);
    ctx.stroke();
  });
}
