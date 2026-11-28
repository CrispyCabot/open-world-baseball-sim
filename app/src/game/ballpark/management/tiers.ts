import type { StadiumTier } from '@owbs/shared';
import { SANDLOT_FIELD } from '../BallparkField.js';
import { LOT_HALF_WIDTH } from '../field.js';
import type { StadiumPiece } from './StadiumPiece.js';
import type { TierLook } from './TierLook.js';

/** Field-space x of the plots' edges: the west column, the east column and the far east column, with their roads. */
export const WEST_PLOTS = { x0: -101, x1: -47 };
export const EAST_PLOTS = { x0: 47, x1: 101 };
export const FAR_EAST_PLOTS = { x0: 101, x1: 155 };
const LOT_Z = { z0: -15, z1: 79 };
const WIDE_FIELD = 58;

function sideStands(x0: number, x1: number, z0: number, z1: number, rows: number, base: number, rise: number, roof: boolean): StadiumPiece[] {
  return [
    { kind: 'stand', x0, x1, z0, z1, facing: 'x-', rows, base, rise, roof },
    { kind: 'stand', x0: -x1, x1: -x0, z0, z1, facing: 'x+', rows, base, rise, roof },
  ];
}

function behindHome(half: number, rows: number, rise: number): StadiumPiece {
  return { kind: 'stand', x0: -half, x1: half, z0: -15, z1: -12.6, facing: 'z+', rows, base: 1, rise, roof: false, gaps: [[8.5, 17.5]] };
}

function westGrounds(): StadiumPiece[] {
  return [
    { kind: 'ground', ...WEST_PLOTS, ...LOT_Z, surface: 'plaza' },
    { kind: 'ground', x0: -100, x1: -86, z0: 50, z1: 78, surface: 'lawn' },
    { kind: 'arch', x: -80, z: -13.5, width: 10, text: 'BALLPARK' },
  ];
}

function eastGrounds(): StadiumPiece[] {
  return [
    { kind: 'ground', ...EAST_PLOTS, ...LOT_Z, surface: 'plaza' },
    { kind: 'ground', x0: 83, x1: 100, z0: 50, z1: 78, surface: 'parking' },
    { kind: 'arch', x: 90, z: -13.5, width: 12, text: 'GATE B' },
  ];
}

const SANDLOT_TOWERS: [number, number][] = [
  [-46, -14],
  [-46, 26],
  [-46, 66],
  [46, -14],
  [46, 26],
  [46, 66],
];
const MINOR_TOWERS: [number, number][] = [
  [-61.5, -8],
  [-61.5, 26],
  [-61.5, 58],
  [46, -14],
  [46, 26],
  [46, 66],
];
const MAJOR_TOWERS: [number, number][] = [
  [-81.5, -8],
  [-81.5, 26],
  [-81.5, 58],
  [81.5, -8],
  [81.5, 26],
  [81.5, 58],
];
const DUGOUT = { from: 9, to: 19, out: 7, depth: 2.6 };

const MAJOR_BOWL: StadiumPiece[] = [
  ...sideStands(45, 54, -12, 36, 9, 1, 0.5, false),
  behindHome(44, 3, 0.55),
  { kind: 'building', x0: -16, x1: 8, z0: -15.2, z1: -12.6, height: 4, raise: 2.2 },
  ...sideStands(60, 80, -12, 60, 14, 6, 0.75, true),
  { kind: 'building', x0: -97, x1: -83, z0: -12, z1: 46, height: 9, sign: 'CONCOURSE', signFacing: 'x-' },
  { kind: 'building', x0: 83, x1: 97, z0: -12, z1: 46, height: 9, sign: 'CONCOURSE', signFacing: 'x+' },
];

/** The tier ladder, Sandlot first. Each step dresses the field, adds stands and boards, and restyles the facilities. */
export const TIER_LOOKS: Record<StadiumTier, TierLook> = {
  sandlot: {
    blurb: 'A dirt infield, a chain-link backstop and a wooden board.',
    field: SANDLOT_FIELD,
    fieldHalfWidth: LOT_HALF_WIDTH,
    palette: {
      concrete: '#8f8b82',
      seat: '#7a6a55',
      steel: '#6d7378',
      roof: '#5b5f63',
      wall: '#8a7d6b',
      glass: '#2c3a44',
      trim: '#f2c14e',
      glow: null,
      board: '#24452f',
      plaza: '#b8b2a5',
      lawn: '#5d9447',
    },
    pieces: [],
    facilities: {
      towerHeight: 18,
      tower: '#6d7378',
      wall: '#8a8f94',
      roof: '#5b5f63',
      trim: '#f2c14e',
      glass: '#2c3a44',
      net: '#30353a',
      frame: '#6d7378',
      turf: '#4f7d3a',
      glow: null,
      font: 'bold 64px sans-serif',
    },
    towers: SANDLOT_TOWERS,
    dugout: DUGOUT,
  },
  highSchool: {
    blurb: 'Aluminium bleachers down both lines, a simple scoreboard and a school-blue fence.',
    field: { ...SANDLOT_FIELD, dirt: '#b07a4e', fence: '#1f3d6b', backstopBase: '#1f3d6b' },
    fieldHalfWidth: LOT_HALF_WIDTH,
    palette: {
      concrete: '#9a968c',
      seat: '#c9ced3',
      steel: '#a7adb3',
      roof: '#6c7680',
      wall: '#a8573f',
      glass: '#2c3a44',
      trim: '#1f3d6b',
      glow: null,
      board: '#1f3d2c',
      plaza: '#b8b2a5',
      lawn: '#5d9447',
    },
    pieces: [...sideStands(37, 43.5, -4, 22, 6, 0.5, 0.38, false), { kind: 'scoreboard', x: 22, z: 76.5, width: 8, height: 4, raise: 2.5, style: 'simple' }],
    facilities: {
      towerHeight: 20,
      tower: '#9aa1a8',
      wall: '#a8573f',
      roof: '#4a5560',
      trim: '#1f3d6b',
      glass: '#2c3a44',
      net: '#30353a',
      frame: '#9aa1a8',
      turf: '#3f7a3a',
      glow: null,
      font: 'bold 64px sans-serif',
    },
    towers: SANDLOT_TOWERS,
    dugout: DUGOUT,
  },
  college: {
    blurb: 'Covered grandstands, seats behind home, a proper scoreboard, a warning track and padded walls.',
    field: {
      ...SANDLOT_FIELD,
      dirt: '#b5764a',
      fence: '#1d3557',
      padded: true,
      warningTrack: true,
      stripes: ['#5a9a45', '#4f8a3d'],
      net: '#2a2f35',
      netOpacity: 0.45,
      backstopBase: '#7a3b2e',
      post: '#22262b',
    },
    fieldHalfWidth: LOT_HALF_WIDTH,
    palette: {
      concrete: '#a39f95',
      seat: '#9e2a2b',
      steel: '#3d4247',
      roof: '#2f3a45',
      wall: '#8c4a36',
      glass: '#26343f',
      trim: '#e8e1d0',
      glow: null,
      board: '#1b1f24',
      plaza: '#b8b2a5',
      lawn: '#5d9447',
    },
    pieces: [
      ...sideStands(35, 44, -10, 28, 9, 0.9, 0.42, true),
      behindHome(30, 3, 0.5),
      { kind: 'scoreboard', x: 22, z: 77, width: 12, height: 6, raise: 3, style: 'proper' },
    ],
    facilities: {
      towerHeight: 24,
      tower: '#3d4247',
      wall: '#8c4a36',
      roof: '#2f3a45',
      trim: '#9e2a2b',
      glass: '#26343f',
      net: '#25292d',
      frame: '#3d4247',
      turf: '#3c7a3c',
      glow: null,
      font: 'bold 60px serif',
    },
    towers: SANDLOT_TOWERS,
    dugout: DUGOUT,
  },
  minorLeagues: {
    blurb: 'A small stadium: seats wrap the infield, a press box, a big first-base grandstand and a concourse on the west plots.',
    field: {
      ...SANDLOT_FIELD,
      dirt: '#b8774a',
      fence: '#1a4a2e',
      padded: true,
      warningTrack: true,
      stripes: ['#5c9e46', '#4c8a3a'],
      net: '#22262b',
      netOpacity: 0.5,
      backstopBase: '#6e3a2c',
      post: '#22262b',
    },
    fieldHalfWidth: LOT_HALF_WIDTH,
    palette: {
      concrete: '#b0aca2',
      seat: '#1f5fa8',
      steel: '#2e3238',
      roof: '#e8e4da',
      wall: '#c7b79c',
      glass: '#213040',
      trim: '#c8102e',
      glow: null,
      board: '#15181c',
      plaza: '#bdb6a6',
      lawn: '#5d9447',
    },
    pieces: [
      ...westGrounds(),
      ...sideStands(34, 44, -12, 28, 10, 1, 0.45, true),
      behindHome(33, 3, 0.55),
      { kind: 'building', x0: -8, x1: 8, z0: -15.2, z1: -12.8, height: 3, raise: 2.2 },
      { kind: 'stand', x0: -60, x1: -47.5, z0: -12, z1: 40, facing: 'x+', rows: 12, base: 2.5, rise: 0.6, roof: true },
      { kind: 'building', x0: -74, x1: -63, z0: -12, z1: 46, height: 7, sign: 'CONCOURSE', signFacing: 'x-' },
      { kind: 'scoreboard', x: 22, z: 77, width: 14, height: 7, raise: 3, style: 'video' },
    ],
    facilities: {
      towerHeight: 28,
      tower: '#2e3238',
      wall: '#c7b79c',
      roof: '#e8e4da',
      trim: '#1f5fa8',
      glass: '#213040',
      net: '#22262b',
      frame: '#2e3238',
      turf: '#3e8040',
      glow: null,
      font: 'bold 60px sans-serif',
    },
    towers: MINOR_TOWERS,
    dugout: DUGOUT,
  },
  majorLeagues: {
    blurb: 'A full stadium on both plots: upper decks, a giant video board and a field widened to a full 250 ft arc.',
    field: {
      ...SANDLOT_FIELD,
      fence: '#0f3b24',
      cap: '#f5d06a',
      padded: true,
      warningTrack: true,
      stripes: ['#5fa348', '#4a8b39'],
      net: '#1c2024',
      netOpacity: 0.55,
      backstopBase: '#2a2d31',
      post: '#22262b',
    },
    fieldHalfWidth: WIDE_FIELD,
    palette: {
      concrete: '#bdb9b0',
      seat: '#14365e',
      steel: '#22262b',
      roof: '#eef0f2',
      wall: '#d4cfc4',
      glass: '#1b2a38',
      trim: '#c8102e',
      glow: null,
      board: '#0d0f12',
      plaza: '#c2bcae',
      lawn: '#5d9447',
    },
    pieces: [...westGrounds(), ...eastGrounds(), ...MAJOR_BOWL, { kind: 'scoreboard', x: 0, z: 77.8, width: 32, height: 14, raise: 6, style: 'jumbo' }],
    facilities: {
      towerHeight: 34,
      tower: '#22262b',
      wall: '#d4cfc4',
      roof: '#eef0f2',
      trim: '#14365e',
      glass: '#1b2a38',
      net: '#1c2024',
      frame: '#22262b',
      turf: '#3f8a42',
      glow: null,
      font: 'bold 58px sans-serif',
    },
    towers: MAJOR_TOWERS,
    dugout: DUGOUT,
  },
  spaceLeagues: {
    blurb: 'A futuristic stadium with glowing trims, a holographic board, a halo overhead and a launch pad on the far east plots.',
    field: {
      dirt: '#c0603a',
      fence: '#1a1240',
      cap: '#7ff6ff',
      capGlow: '#38f0ff',
      padded: true,
      warningTrack: true,
      stripes: ['#3fa57a', '#2f8c66'],
      net: '#0f1530',
      netOpacity: 0.55,
      backstopBase: '#1a1240',
      post: '#c9d1de',
    },
    fieldHalfWidth: WIDE_FIELD,
    palette: {
      concrete: '#d8dde6',
      seat: '#3b2a6e',
      steel: '#c9d1de',
      roof: '#f4f6fb',
      wall: '#e9edf4',
      glass: '#121a33',
      trim: '#7ff6ff',
      glow: '#38f0ff',
      board: '#0b0f1f',
      plaza: '#c3c8d6',
      lawn: '#3f9a74',
    },
    pieces: [
      ...westGrounds(),
      ...eastGrounds(),
      { kind: 'ground', ...FAR_EAST_PLOTS, ...LOT_Z, surface: 'plaza' },
      ...MAJOR_BOWL,
      { kind: 'scoreboard', x: 0, z: 77.8, width: 30, height: 14, raise: 7, style: 'hologram' },
      { kind: 'halo', radius: 92, height: 48 },
      { kind: 'rocket', x: 128, z: 30 },
      { kind: 'arch', x: 128, z: -13.5, width: 14, text: 'LAUNCH PAD' },
    ],
    facilities: {
      towerHeight: 40,
      tower: '#e9edf4',
      wall: '#e9edf4',
      roof: '#f4f6fb',
      trim: '#7ff6ff',
      glass: '#121a33',
      net: '#38f0ff',
      frame: '#c9d1de',
      turf: '#2f8c66',
      glow: '#38f0ff',
      font: 'bold 60px monospace',
    },
    towers: MAJOR_TOWERS,
    dugout: DUGOUT,
  },
};

/** Where the facilities that are their own buildings stand, in field space. */
export const FACILITY_SPOTS = {
  weightRoom: { x0: 36, x1: 46, z0: 70, z1: 78 },
  battingCages: { x0: -46, x1: -34, z0: 70.2, z1: 78.2 },
  executiveOffices: { x0: -99, x1: -85, z0: 56, z1: 74 },
  lightsSwitch: { x: -12.5, z: -10.5 },
};
