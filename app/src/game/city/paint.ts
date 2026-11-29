import * as THREE from 'three';
import { createRandom } from '../random.js';

export type Rgb = readonly [number, number, number];

export function rgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function shade(color: Rgb, by: number): Rgb {
  return [color[0] * by, color[1] * by, color[2] * by];
}

function dataTexture(data: Uint8Array, size: number, color: boolean): THREE.DataTexture {
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** A square RGBA picture painted in metres, y up from the bottom edge, so row 0 is the texture's v = 0. */
export class ColorLayer {
  readonly data: Uint8Array;
  private readonly scaleX: number;
  private readonly scaleY: number;

  constructor(
    readonly size: number,
    spanX: number,
    spanY: number,
  ) {
    this.data = new Uint8Array(size * size * 4).fill(255);
    this.scaleX = size / spanX;
    this.scaleY = size / spanY;
  }

  private bounds(x0: number, y0: number, x1: number, y1: number): [number, number, number, number] {
    const px = (value: number, scale: number) => Math.max(0, Math.min(this.size, Math.round(value * scale)));
    return [px(x0, this.scaleX), px(y0, this.scaleY), px(x1, this.scaleX), px(y1, this.scaleY)];
  }

  /** Fills a rectangle, blending from bottom to top colour when top is given. */
  rect(x0: number, y0: number, x1: number, y1: number, bottom: Rgb, top: Rgb = bottom, alpha = 1) {
    const [a, b, c, d] = this.bounds(x0, y0, x1, y1);
    for (let y = b; y < d; y++) {
      const [r, g, bl] = mix(bottom, top, d - b > 1 ? (y - b) / (d - b - 1) : 0);
      const data = this.data;
      for (let i = (y * this.size + a) * 4, end = (y * this.size + c) * 4; i < end; i += 4) {
        data[i] = data[i]! + (r - data[i]!) * alpha;
        data[i + 1] = data[i + 1]! + (g - data[i + 1]!) * alpha;
        data[i + 2] = data[i + 2]! + (bl - data[i + 2]!) * alpha;
      }
    }
  }

  /** Paints every pixel from a function of its place in metres. */
  each(paint: (x: number, y: number) => Rgb) {
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        const color = paint((x + 0.5) / this.scaleX, (y + 0.5) / this.scaleY);
        const i = (y * this.size + x) * 4;
        this.data[i] = color[0];
        this.data[i + 1] = color[1];
        this.data[i + 2] = color[2];
      }
    }
  }

  /** Brightens and darkens single pixels a little, for the grain of a wall. */
  grain(seed: number, amount: number) {
    const random = createRandom(seed);
    const data = this.data;
    for (let i = 0; i < data.length; i += 4) {
      const by = 1 + (random() - 0.5) * amount;
      data[i] = Math.min(255, data[i]! * by);
      data[i + 1] = Math.min(255, data[i + 1]! * by);
      data[i + 2] = Math.min(255, data[i + 2]! * by);
    }
  }

  texture(color = true): THREE.DataTexture {
    return dataTexture(this.data, this.size, color);
  }
}

/** Heights in metres painted the same way, turned into a tangent-space normal map. */
export class HeightLayer {
  readonly heights: Float32Array;
  private readonly scaleX: number;
  private readonly scaleY: number;

  constructor(
    readonly size: number,
    spanX: number,
    spanY: number,
  ) {
    this.heights = new Float32Array(size * size);
    this.scaleX = size / spanX;
    this.scaleY = size / spanY;
  }

  rect(x0: number, y0: number, x1: number, y1: number, height: number) {
    const px = (value: number, scale: number) => Math.max(0, Math.min(this.size, Math.round(value * scale)));
    for (let y = px(y0, this.scaleY); y < px(y1, this.scaleY); y++) this.heights.fill(height, y * this.size + px(x0, this.scaleX), y * this.size + px(x1, this.scaleX));
  }

  each(height: (x: number, y: number) => number) {
    for (let y = 0; y < this.size; y++) for (let x = 0; x < this.size; x++) this.heights[y * this.size + x] = height((x + 0.5) / this.scaleX, (y + 0.5) / this.scaleY);
  }

  normalMap(): THREE.DataTexture {
    const { size, heights, scaleX, scaleY } = this;
    const data = new Uint8Array(size * size * 4);
    const at = (x: number, y: number) => heights[((y + size) % size) * size + ((x + size) % size)] ?? 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = ((at(x + 1, y) - at(x - 1, y)) * scaleX) / 2;
        const dy = ((at(x, y + 1) - at(x, y - 1)) * scaleY) / 2;
        const length = Math.hypot(dx, dy, 1);
        const i = (y * size + x) * 4;
        data[i] = ((-dx / length) * 0.5 + 0.5) * 255;
        data[i + 1] = ((-dy / length) * 0.5 + 0.5) * 255;
        data[i + 2] = (0.5 / length + 0.5) * 255;
        data[i + 3] = 255;
      }
    }
    return dataTexture(data, size, false);
  }
}
