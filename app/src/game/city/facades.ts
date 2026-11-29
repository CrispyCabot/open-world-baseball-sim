import * as THREE from 'three';
import { createRandom } from '../random.js';
import { FACADE_BAYS } from '../textures.js';
import type { FacadePalette } from './FacadePalette.js';
import type { FacadeStyle } from './FacadeStyle.js';
import { ColorLayer, HeightLayer, mix, rgb, shade, type Rgb } from './paint.js';

export const FACADE_KINDS = ['render', 'brick', 'curtain', 'ribbon', 'panel'] as const;
export type FacadeKind = (typeof FACADE_KINDS)[number];

export const BAY = 3.2;
export const STOREY = 3.4;
const SPAN_X = BAY * FACADE_BAYS;
const SPAN_Y = STOREY * FACADE_BAYS;
const COLOR_SIZE = 512;
const DETAIL_SIZE = 256;

type Part = 'frame' | 'glass' | 'sill' | 'lintel' | 'mullion' | 'spandrel' | 'shadow' | 'joint';
/** A rectangle of one part of a bay, in metres from the bay's bottom left corner. */
type Shape = readonly [part: Part, x0: number, y0: number, x1: number, y1: number];

const DEPTH: Record<Part, number> = { frame: -0.03, glass: -0.12, sill: 0.05, lintel: 0.03, mullion: -0.07, spandrel: -0.03, shadow: 0, joint: -0.012 };

export const FACADE_STYLES: readonly FacadeStyle[] = [
  {
    kind: 'render',
    weights: [0.42, 0.25, 0],
    roughness: 0.88,
    palettes: [
      { wall: '#d8ccb4', frame: '#f3eee2', trim: '#efe7d6', glass: ['#2f3b46', '#7f98ab'] },
      { wall: '#b9c0c4', frame: '#f0f1f0', trim: '#dfe2e2', glass: ['#2c3640', '#7890a3'] },
      { wall: '#c7a982', frame: '#4f3f31', trim: '#e3d5bd', glass: ['#2d353b', '#738a99'] },
      { wall: '#a3b097', frame: '#f2f0e6', trim: '#e6e3d6', glass: ['#2e3a40', '#7b95a4'] },
    ],
  },
  {
    kind: 'brick',
    weights: [0.45, 0.3, 0],
    roughness: 0.92,
    palettes: [
      { wall: '#8c4634', frame: '#efe9dc', trim: '#d9cfbd', glass: ['#29333b', '#6f8797'] },
      { wall: '#6b4536', frame: '#e8e0d0', trim: '#cfc3ad', glass: ['#2a3036', '#6a7f8c'] },
      { wall: '#bf9f78', frame: '#3b464e', trim: '#e8dcc6', glass: ['#2b343a', '#71889a'] },
    ],
  },
  {
    kind: 'curtain',
    weights: [0, 0.07, 0.55],
    roughness: 0.32,
    palettes: [
      { wall: '#2e3a42', frame: '#2e3a42', trim: '#3a464e', glass: ['#3c5a68', '#9cc0cf'], spandrel: '#33454f' },
      { wall: '#2b2723', frame: '#2b2723', trim: '#3a342e', glass: ['#4a3f33', '#b59f82'], spandrel: '#3d342b' },
      { wall: '#c9d0d6', frame: '#c9d0d6', trim: '#dfe4e8', glass: ['#48606f', '#a9c3d4'], spandrel: '#8d9aa4' },
    ],
  },
  {
    kind: 'ribbon',
    weights: [0, 0.2, 0.25],
    roughness: 0.6,
    palettes: [
      { wall: '#dad8d1', frame: '#3a4148', trim: '#ecebe6', glass: ['#2f3d48', '#8aa6b8'] },
      { wall: '#a6aaad', frame: '#22272c', trim: '#c3c6c8', glass: ['#2a343c', '#7f99aa'] },
    ],
  },
  {
    kind: 'panel',
    weights: [0.13, 0.18, 0.2],
    roughness: 0.7,
    palettes: [
      { wall: '#4b5157', frame: '#c9ced3', trim: '#5c636a', glass: ['#28323a', '#7a92a3'] },
      { wall: '#b0664b', frame: '#2a2d30', trim: '#c27a5f', glass: ['#2a3238', '#7690a0'] },
    ],
  },
];

function windowsOf(kind: FacadeKind, row: number): Shape[] {
  switch (kind) {
    case 'render':
      return [
        ['shadow', 0.8, 0.6, 2.4, 0.72],
        ['sill', 0.75, 0.72, 2.45, 0.85],
        ['lintel', 0.82, 2.6, 2.38, 2.74],
        ['frame', 0.9, 0.85, 2.3, 2.6],
        ['glass', 0.97, 0.92, 2.23, 2.53],
        ['mullion', 1.575, 0.92, 1.625, 2.53],
        ['mullion', 0.97, 2.0, 2.23, 2.05],
      ];
    case 'brick':
      return [
        ['shadow', 0.92, 0.58, 2.28, 0.68],
        ['sill', 0.88, 0.68, 2.32, 0.8],
        ['lintel', 0.92, 2.75, 2.28, 2.95],
        ['frame', 1.0, 0.8, 2.2, 2.75],
        ['glass', 1.07, 0.87, 2.13, 2.68],
        ['mullion', 1.575, 0.87, 1.625, 2.68],
        ['mullion', 1.07, 1.78, 2.13, 1.83],
      ];
    case 'curtain':
      return [
        ['spandrel', 0, 0, 3.2, 0.9],
        ['glass', 0.04, 0.95, 1.56, 3.36],
        ['glass', 1.64, 0.95, 3.16, 3.36],
        ['joint', 0, 0.9, 3.2, 0.95],
      ];
    case 'ribbon':
      return [
        ['shadow', 0, 0.82, 3.2, 0.9],
        ['frame', 0, 0.9, 3.2, 2.6],
        ['glass', 0, 0.96, 3.2, 2.54],
        ['mullion', 0, 0.96, 0.05, 2.54],
        ['mullion', 1.575, 0.96, 1.625, 2.54],
      ];
    case 'panel': {
      const x = row % 2 ? 1.75 : 0.35;
      return [
        ['joint', 0, 0, 3.2, 0.03],
        ['joint', 1.585, 0, 1.615, 3.4],
        ['frame', x, 0.8, x + 1.1, 2.45],
        ['glass', x + 0.08, 0.88, x + 1.02, 2.37],
      ];
    }
  }
}

function hash(...values: number[]): number {
  let h = 2166136261;
  for (const value of values) h = Math.imul(h ^ Math.round(value * 1000), 16777619);
  return (h >>> 0) / 4294967296;
}

function brickWall(wall: Rgb, mortar: Rgb) {
  const course = 0.075;
  const brick = 0.23;
  return (x: number, y: number): Rgb => {
    const row = Math.floor(y / course);
    const along = x + (row % 2) * (brick / 2);
    const column = Math.floor(along / brick);
    if (y - row * course < 0.012 || along - column * brick < 0.012) return mortar;
    return shade(wall, 0.88 + hash(row, column) * 0.22);
  };
}

function eachBay(paint: (left: number, bottom: number, col: number, row: number) => void) {
  for (let row = 0; row < FACADE_BAYS; row++) for (let col = 0; col < FACADE_BAYS; col++) paint(col * BAY, row * STOREY, col, row);
}

function colorMap(style: FacadeStyle, palette: FacadePalette, seed: number): THREE.DataTexture {
  const layer = new ColorLayer(COLOR_SIZE, SPAN_X, SPAN_Y);
  const wall = rgb(palette.wall);
  const frame = rgb(palette.frame);
  const trim = rgb(palette.trim);
  const [low, high] = palette.glass.map(rgb) as [Rgb, Rgb];
  if (style.kind === 'brick') layer.each(brickWall(wall, mix(wall, [205, 200, 190], 0.65)));
  else layer.rect(0, 0, SPAN_X, SPAN_Y, wall);
  const colors: Record<Part, Rgb> = {
    frame,
    glass: low,
    sill: trim,
    lintel: trim,
    mullion: frame,
    spandrel: rgb(palette.spandrel ?? palette.wall),
    shadow: shade(wall, 0.62),
    joint: shade(wall, 0.72),
  };
  eachBay((left, bottom, col, row) => {
    windowsOf(style.kind, row).forEach(([part, x0, y0, x1, y1], index) => {
      if (part !== 'glass') {
        layer.rect(left + x0, bottom + y0, left + x1, bottom + y1, colors[part]);
        return;
      }
      const tint = 0.85 + hash(seed, col, row, index) * 0.3;
      layer.rect(left + x0, bottom + y0, left + x1, bottom + y1, shade(low, tint), shade(high, tint));
      if (style.kind === 'render' || style.kind === 'brick') {
        const drawn = hash(seed + 1, col, row, index);
        if (drawn < 0.35) layer.rect(left + x0, bottom + y1 - (y1 - y0) * (0.25 + drawn), left + x1, bottom + y1, rgb('#d9cdb6'), rgb('#e9e0cc'), 0.85);
      }
      layer.rect(left + x0, bottom + y0 + (y1 - y0) * 0.55, left + x0 + (x1 - x0) * 0.3, bottom + y1, [255, 255, 255], [255, 255, 255], 0.07);
    });
  });
  if (style.kind !== 'curtain') layer.grain(seed, style.kind === 'brick' ? 0.06 : 0.1);
  return layer.texture();
}

function normalMap(style: FacadeStyle): THREE.DataTexture {
  const layer = new HeightLayer(DETAIL_SIZE, SPAN_X, SPAN_Y);
  if (style.kind === 'brick') {
    const pattern = brickWall([1, 1, 1], [0, 0, 0]);
    layer.each((x, y) => (pattern(x, y)[0] === 0 ? -0.01 : 0));
  }
  eachBay((left, bottom, _col, row) => {
    for (const [part, x0, y0, x1, y1] of windowsOf(style.kind, row)) if (part !== 'shadow') layer.rect(left + x0, bottom + y0, left + x1, bottom + y1, DEPTH[part]);
  });
  return layer.normalMap();
}

/** Night windows: a random set of panes lit warm or cool, some with blinds half down. */
function glowMap(style: FacadeStyle, seed: number): THREE.DataTexture {
  const layer = new ColorLayer(DETAIL_SIZE, SPAN_X, SPAN_Y);
  layer.rect(0, 0, SPAN_X, SPAN_Y, [0, 0, 0]);
  const random = createRandom(seed);
  const office = style.kind === 'curtain' || style.kind === 'ribbon';
  eachBay((left, bottom, _col, row) => {
    windowsOf(style.kind, row).forEach(([part, x0, y0, x1, y1]) => {
      if (part !== 'glass' || random() > 0.45) return;
      const roll = random();
      const color = rgb(office ? (roll < 0.6 ? '#e8efff' : '#fff1d6') : roll < 0.4 ? '#ffd29a' : roll < 0.85 ? '#ffe9c4' : '#cfe0ff');
      const blind = random() < 0.3 ? 0.35 + random() * 0.4 : 0;
      const split = y1 - (y1 - y0) * blind;
      layer.rect(left + x0, bottom + y0, left + x1, bottom + split, shade(color, 0.85), color);
      if (blind) layer.rect(left + x0, bottom + split, left + x1, bottom + y1, shade(color, 0.35));
    });
  });
  return layer.texture();
}

/** Every facade material: one per palette of every style, sharing each style's normal and night maps. */
export function facadeMaterials(): { material: THREE.MeshStandardMaterial; style: FacadeStyle; palette: FacadePalette }[] {
  return FACADE_STYLES.flatMap((style, s) => {
    const normal = normalMap(style);
    const glow = glowMap(style, 100 + s);
    return style.palettes.map((palette, p) => ({
      style,
      palette,
      material: new THREE.MeshStandardMaterial({
        map: colorMap(style, palette, 200 + s * 10 + p),
        normalMap: normal,
        normalScale: new THREE.Vector2(0.9, 0.9),
        emissiveMap: glow,
        emissive: '#ffffff',
        emissiveIntensity: 0,
        roughness: style.roughness,
      }),
    }));
  });
}

/** Where a window's frame sits in its bay (x across from the bay's left, y up from the storey's floor), if the kind has one. */
export function windowFrame(kind: FacadeKind, row: number): readonly [x0: number, x1: number, y0: number, y1: number] | null {
  const frame = windowsOf(kind, row).find(([part]) => part === 'frame');
  return frame ? [frame[1], frame[2], frame[3], frame[4]] : null;
}
