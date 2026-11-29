import type { ConcessionSign, StadiumTier } from '@owbs/shared';
import { SANDLOT_FIELD } from '../BallparkField.js';
import { FOOT, REGULATION_BASES, SANDLOT_SHAPE, shapeReach } from '../field.js';
import { GLOW_POLE, LIT_POLE, PAINTED_POLE, SCREEN_POLE, TALL_SCREEN_POLE } from '../foulPoles.js';
import type { FieldShape } from '../FieldShape.js';
import type { StadiumPiece } from './StadiumPiece.js';
import type { TierLook } from './TierLook.js';

/** Field-space x of the far east column of plots with its road, which the Space Leagues launch pad takes. */
export const FAR_EAST_PLOTS = { x0: 101, x1: 155 };
const LOT_Z = { z0: -15, z1: 79 };
const DEGREE = Math.PI / 180;

/** A 269 ft line and a 361 ft centre field, as wide and deep as the roads round the lot and the centre field blocks allow. */
const MINOR_SHAPE: FieldShape = { centre: 110, lines: 82, sideWall: 58, foulWidth: 22, bases: REGULATION_BASES };
/** 330 ft down the lines and 400 ft to centre, with the blocks either side taken in. */
const MAJOR_SHAPE: FieldShape = { centre: 121.9, lines: 100.6, sideWall: Infinity, foulWidth: 22, openings: [27], bases: REGULATION_BASES };
/** The sandlot's walls with the infield grown from 60 ft bases toward 90, a step per level. */
const HIGH_SCHOOL_SHAPE: FieldShape = { ...SANDLOT_SHAPE, bases: 70 * FOOT };
const COLLEGE_SHAPE: FieldShape = { ...SANDLOT_SHAPE, bases: 80 * FOOT };
/** 400 ft down the lines and 500 ft to centre round a 110 ft infield, out over the outfield corner and deep centre plots. */
const SPACE_SHAPE: FieldShape = { centre: 152.4, lines: 121.9, sideWall: Infinity, foulWidth: 22, openings: [27], bases: 110 * FOOT };

/** A point by how far along a foul line it is from home and how far out into foul territory, on one side (1 is third base). */
function offLine(side: number, along: number, out: number): [number, number] {
  return [(side * (along + out)) / Math.SQRT2, (along - out) / Math.SQRT2];
}

/** Seats down both foul lines, from `a0` to `a1` along each line and `o0` to `o1` out from it. */
function lineSeats(a0: number, a1: number, o0: number, o1: number, rows: number, base: number, rise: number, roof: boolean): StadiumPiece[] {
  return [-1, 1].map((side) => ({ kind: 'seats', from: offLine(side, a0, o0), to: offLine(side, a1, o0), depth: o1 - o0, rows, base, rise, roof }));
}

/** A concourse down both lines, with a rail along its outer edge over `rails` (distances down the line). */
function lineDeck(a0: number, a1: number, o0: number, o1: number, height: number, rails: [number, number][] = []): StadiumPiece[] {
  return [-1, 1].map((side) => ({
    kind: 'deck',
    from: offLine(side, a0, o0),
    to: offLine(side, a1, o0),
    depth: o1 - o0,
    height,
    rails: rails.map(([r0, r1]): [number, number] => [r0 - a0, r1 - a0]),
  }));
}

/** Concession stands down one line at `out` off it, their counters facing the field. */
function lineStalls(side: number, out: number, y: number, stalls: [number, ConcessionSign][]): StadiumPiece[] {
  return stalls.map(([along, text], n) => {
    const [x, z] = offLine(side, along, out);
    return { kind: 'stall', spot: `${side < 0 ? 'first' : 'third'}-concourse-${n + 1}`, x, z, turn: -side * (Math.PI / 4), y, text };
  });
}

/** Seats behind the outfield fence from one angle to another (degrees, positive toward left field), `gap` metres back from it. */
function fenceSeats(shape: FieldShape, from: number, to: number, gap: number, rows: number, rise: number, base = 1): StadiumPiece {
  const at = (angle: number): [number, number] => {
    const reach = shapeReach(shape, angle * DEGREE) + gap;
    return [Math.sin(angle * DEGREE) * reach, Math.cos(angle * DEGREE) * reach];
  };
  return { kind: 'seats', from: at(from), to: at(to), depth: rows, rows, base, rise, roof: false };
}

/** Outfield bleachers from one angle to another in `parts` straight runs, so each run stays close to a curved wall. */
function fenceBleachers(shape: FieldShape, from: number, to: number, parts: number, rows: number): StadiumPiece[] {
  return Array.from({ length: parts }, (_, n) => {
    const a = from + ((to - from) * n) / parts;
    return fenceSeats(shape, a, a + (to - from) / parts, 3, rows, STEP, STEP);
  });
}

/** A scoreboard behind the outfield fence at an angle (degrees), `gap` metres back from it. */
function fenceScoreboard(shape: FieldShape, angle: number, gap: number, width: number, height: number, raise: number, style: 'video' | 'jumbo' | 'hologram'): StadiumPiece {
  const reach = shapeReach(shape, angle * DEGREE) + gap;
  return { kind: 'scoreboard', x: Math.sin(angle * DEGREE) * reach, z: Math.cos(angle * DEGREE) * reach, width, height, raise, style };
}

function sideStands(x0: number, x1: number, z0: number, z1: number, rows: number, base: number, rise: number, roof: boolean): StadiumPiece[] {
  return [
    { kind: 'stand', x0, x1, z0, z1, facing: 'x-', rows, base, rise, roof },
    { kind: 'stand', x0: -x1, x1: -x0, z0, z1, facing: 'x+', rows, base, rise, roof },
  ];
}

function behindHome(half: number, rows: number, rise: number): StadiumPiece {
  return { kind: 'stand', x0: -half, x1: half, z0: -15, z1: -12.6, facing: 'z+', rows, base: 1, rise, roof: false, gaps: [[8.5, 17.5]] };
}

/** The roads either side of the lot and the centre field blocks, paved over for Minor Leagues and up. */
const MINOR_GROUNDS: StadiumPiece[] = [
  { kind: 'ground', x0: -61, x1: -47, ...LOT_Z, surface: 'plaza' },
  { kind: 'ground', x0: 47, x1: 61, ...LOT_Z, surface: 'plaza' },
  { kind: 'ground', x0: -61, x1: 61, z0: 79, z1: 133, surface: 'plaza' },
];

/** Major Leagues adds the blocks either side and the road along the centre field blocks. */
const MAJOR_GROUNDS: StadiumPiece[] = [
  { kind: 'ground', x0: -101, x1: -47, ...LOT_Z, surface: 'plaza' },
  { kind: 'ground', x0: 47, x1: 101, ...LOT_Z, surface: 'plaza' },
  { kind: 'ground', x0: -101, x1: 101, z0: 79, z1: 93, surface: 'plaza' },
  { kind: 'ground', x0: -61, x1: 61, z0: 93, z1: 133, surface: 'plaza' },
];

const MINOR_PARK: StadiumPiece[] = [
  ...MINOR_GROUNDS,
  ...lineSeats(12, 50, 23, 33, 10, 1.5, 0.45, true),
  behindHome(26, 3, 0.55),
  { kind: 'building', x0: -8, x1: 8, z0: -15.2, z1: -12.8, height: 3, raise: 2.2 },
  fenceSeats(MINOR_SHAPE, -6, -24, 3, 7, 0.45),
  { kind: 'ground', x0: 42, x1: 60, z0: 96, z1: 131, surface: 'lawn' },
  fenceScoreboard(MINOR_SHAPE, 14, 14, 14, 7, 3, 'video'),
  { kind: 'arch', x: -20, z: 131.5, width: 10, text: 'BALLPARK' },
];

/** Every riser in the bowl is one the player can step, so the seats, the concourse and the upper deck can all be walked. */
const STEP = 0.42;
const CONCOURSE = STEP * 14;

/**
 * The bowl down the lines, all of it walkable: a lower deck that steps up from the foul territory openings to a
 * concourse with concession stands, a roofed upper deck one step above it, and stairs from the plaza up to each end of
 * the concourse through gates A to D. The team store and the walk-in hall of fame face the north road.
 */
const LINE_BOWL: StadiumPiece[] = [
  ...lineSeats(16, 96, 23, 37, 14, STEP, STEP, false),
  ...lineDeck(22, 98, 37, 43, CONCOURSE, [
    [28, 36],
    [86, 93],
  ]),
  ...lineSeats(36, 86, 43, 54, 11, CONCOURSE + STEP, STEP, true),
  ...lineStalls(-1, 41.9, CONCOURSE, [
    [44, 'HOT DOGS'],
    [58, 'PRETZELS'],
    [72, 'DRINKS'],
  ]),
  ...lineStalls(1, 41.9, CONCOURSE, [
    [44, 'NACHOS'],
    [58, 'BURGERS'],
    [72, 'ICE CREAM'],
  ]),
  behindHome(26, 3, 0.55),
  { kind: 'building', x0: -10, x1: 10, z0: -15.2, z1: -12.8, height: 3.2, raise: 2.2 },
  ...[-1, 1].flatMap((side): StadiumPiece[] => [
    { kind: 'stairs', x: side * 58.2, z: -11.5, turn: -side * (Math.PI / 2), width: 3, height: CONCOURSE, landing: 4.6, guard: side < 0 ? 1 : -1 },
    { kind: 'arch', x: side * 58.8, z: -11.5, width: 4.6, text: side < 0 ? 'GATE A' : 'GATE B', turn: -side * (Math.PI / 2) },
    { kind: 'stairs', x: side * 97, z: 52.4, turn: Math.PI, width: 3, height: CONCOURSE, landing: 5.6, guard: side < 0 ? 1 : -1 },
    { kind: 'arch', x: side * 97, z: 53.2, width: 4.6, text: side < 0 ? 'GATE C' : 'GATE D', turn: Math.PI },
    side < 0
      ? { kind: 'building', x0: -98, x1: -80, z0: -13, z1: -3, height: 6, sign: 'TEAM STORE', signFacing: 'z-' }
      : { kind: 'hall', x0: 80, x1: 98, z0: -13, z1: -3, height: 6, sign: 'HALL OF FAME' },
  ]),
];

/** A food court of three stalls in a row along x on one side, their counters facing home. */
function foodCourt(side: number, x: number, z: number, texts: ConcessionSign[]): StadiumPiece[] {
  return texts.map((text, n): StadiumPiece => ({ kind: 'stall', spot: `${side < 0 ? 'right' : 'left'}-court-${n + 1}`, x: side * (x + n * 6), z, turn: Math.PI, y: 0, text }));
}

/** Major Leagues: corner seats that step up from the ground, a food court by each outfield corner and outfield bleachers. */
const MAJOR_BOWL: StadiumPiece[] = [
  ...MAJOR_GROUNDS,
  ...LINE_BOWL,
  ...[-1, 1].flatMap((side): StadiumPiece[] => [
    { kind: 'seats', from: [side * 88.5, 57], to: [side * 77, 72.5], depth: 8, rows: 8, base: STEP, rise: STEP, roof: false },
    { kind: 'seats', from: [side * 75, 75.5], to: [side * 66, 86.6], depth: 8, rows: 8, base: STEP, rise: STEP, roof: false },
  ]),
  ...foodCourt(-1, 86, 90, ['BBQ', 'PIZZA', 'TACOS']),
  ...foodCourt(1, 86, 90, ['COFFEE', 'FRIES', 'LEMONADE']),
  fenceSeats(MAJOR_SHAPE, 9, 24, 3, 8, STEP, STEP),
  fenceSeats(MAJOR_SHAPE, -9, -20, 3, 8, STEP, STEP),
  { kind: 'arch', x: -30, z: 131.5, width: 10, text: 'RIGHT FIELD' },
  { kind: 'arch', x: 30, z: 131.5, width: 10, text: 'LEFT FIELD' },
];

/** Space Leagues paves the Major Leagues grounds, the far east column and everything out to the city's south road. */
const SPACE_GROUNDS: StadiumPiece[] = [
  { kind: 'ground', x0: -101, x1: -47, ...LOT_Z, surface: 'plaza' },
  { kind: 'ground', x0: 47, x1: 101, ...LOT_Z, surface: 'plaza' },
  { kind: 'ground', ...FAR_EAST_PLOTS, ...LOT_Z, surface: 'plaza' },
  { kind: 'ground', x0: -101, x1: 101, z0: 79, z1: 187, surface: 'plaza' },
];

/**
 * The 500 ft park: the same bowl down the lines, long bleachers round the outfield in short straight runs that follow
 * the wall, a food court in each deep corner and gates from the south road into the outfield plaza.
 */
const SPACE_BOWL: StadiumPiece[] = [
  ...SPACE_GROUNDS,
  ...LINE_BOWL,
  ...fenceBleachers(SPACE_SHAPE, 9, 33, 4, 10),
  ...fenceBleachers(SPACE_SHAPE, -9, -33, 4, 10),
  ...foodCourt(-1, 64, 176, ['ASTRO DOGS', 'MOON PIES', 'COMET COLA']),
  ...foodCourt(1, 64, 176, ['STAR FRIES', 'ORBIT TACOS', 'ROCKET POPS']),
  { kind: 'arch', x: -40, z: 185.5, width: 10, text: 'RIGHT FIELD' },
  { kind: 'arch', x: 40, z: 185.5, width: 10, text: 'LEFT FIELD' },
];

const SANDLOT_TOWERS: [number, number][] = [
  [-46, -14],
  [-46, 26],
  [-46, 66],
  [46, -14],
  [46, 26],
  [46, 66],
];
const MINOR_TOWERS: [number, number][] = [
  [-38.5, -10.3],
  [-58.3, 9.5],
  [-52, 92],
  [38.5, -10.3],
  [58.3, 9.5],
  [52, 92],
];
const MAJOR_TOWERS: [number, number][] = [
  [-71.8, -8.1],
  [-100, 20.2],
  [-64, 91],
  [71.8, -8.1],
  [100, 20.2],
  [64, 91],
];
const SPACE_TOWERS: [number, number][] = [
  [-71.8, -8.1],
  [-100, 20.2],
  [-96, 110],
  [71.8, -8.1],
  [100, 20.2],
  [96, 110],
];
const DUGOUT = { from: 9, to: 19, out: 7, depth: 3.2 };

/** Behind the right field fence on the lot, along its north edge: the only stretch past the 250 ft fence long enough. */
const LOT_BULLPEN = { x: -23.5, z: 76.5, turn: -Math.PI / 2 };
/** Once the park reaches the centre field plots, the bullpen moves out behind straight-away centre. */
const DEEP_CENTRE_BULLPEN = { x: 12, z: 125.5, turn: -Math.PI / 2 };
/** Inside the side fences on the lot: the weight room past the third base dugout and the cages past the first base one. */
const LOT_SPOTS: TierLook['spots'] = {
  bullpen: LOT_BULLPEN,
  weightRoom: { x0: 25, x1: 34, z0: 2, z1: 12 },
  battingCages: { x0: -33, x1: -25, z0: 2, z1: 14 },
  executiveOffices: { x0: -60, x1: -46, z0: 116, z1: 131 },
};
/** With walls along the foul lines the foul ground runs further out, so they move down the lines to stay inside them. */
const BOWL_SPOTS: TierLook['spots'] = {
  bullpen: DEEP_CENTRE_BULLPEN,
  weightRoom: { x0: 33, x1: 42, z0: 14, z1: 24 },
  battingCages: { x0: -42, x1: -34, z0: 14, z1: 26 },
  executiveOffices: { x0: -60, x1: -46, z0: 116, z1: 131 },
};
const MAJOR_SPOTS: TierLook['spots'] = { ...BOWL_SPOTS, executiveOffices: { x0: -60, x1: -48, z0: 117, z1: 131 } };
/** The 500 ft wall runs over the Major Leagues office spot, so the offices move to the deep right field plaza. */
const SPACE_SPOTS: TierLook['spots'] = { ...BOWL_SPOTS, executiveOffices: { x0: -98, x1: -86, z0: 160, z1: 174 }, bullpen: { x: 12, z: 176, turn: -Math.PI / 2 } };

/** The tier ladder, Sandlot first. Each step dresses the field, adds stands and boards, and restyles the facilities. */
export const TIER_LOOKS: Record<StadiumTier, TierLook> = {
  sandlot: {
    blurb: 'A dirt infield, a chain-link backstop and a wooden board.',
    field: SANDLOT_FIELD,
    shape: SANDLOT_SHAPE,
    spots: LOT_SPOTS,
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
    lights: { height: 14, mast: 'wood', columns: 2, rows: 1, halo: 6, catwalk: false, beam: false },
    dugout: DUGOUT,
    dugoutStyle: { walls: 'chainLink', roof: 'sheet', rail: 'chainLink', bench: 'plank', steps: false, cubbies: false, spareBats: 0, sign: 'none', cooler: false, pad: '#7a6a55' },
    bullpenStyle: { walls: 'chainLink', backstop: 'chainLink', bench: 'plank', roof: false, sign: 'none', lane: 'dirt', glow: false, pad: '#7a6a55' },
  },
  highSchool: {
    blurb: 'Aluminium bleachers down both lines, a simple scoreboard and a school-blue fence.',
    field: { ...SANDLOT_FIELD, dirt: '#b07a4e', fence: '#1f3d6b', backstopBase: '#1f3d6b', pole: PAINTED_POLE },
    shape: HIGH_SCHOOL_SHAPE,
    spots: LOT_SPOTS,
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
    lights: { height: 18, mast: 'pole', columns: 3, rows: 2, halo: 8, catwalk: false, beam: false },
    dugout: DUGOUT,
    dugoutStyle: { walls: 'block', roof: 'flat', rail: 'pipe', bench: 'metal', steps: false, cubbies: false, spareBats: 2, sign: 'painted', cooler: true, pad: '#1f3d6b' },
    bullpenStyle: { walls: 'chainLink', backstop: 'chainLink', bench: 'plank', roof: false, sign: 'painted', lane: 'dirt', glow: false, pad: '#1f3d6b' },
  },
  college: {
    blurb: 'A grass infield, covered grandstands, seats behind home, a proper scoreboard, a warning track and padded walls.',
    field: {
      ...SANDLOT_FIELD,
      dirt: '#b5764a',
      infield: 'grass',
      fence: '#1d3557',
      padded: true,
      warningTrack: true,
      stripes: ['#5a9a45', '#4f8a3d'],
      net: '#2a2f35',
      netOpacity: 0.45,
      backstopBase: '#7a3b2e',
      post: '#22262b',
      pole: SCREEN_POLE,
    },
    shape: COLLEGE_SHAPE,
    spots: LOT_SPOTS,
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
    lights: { height: 24, mast: 'pole', columns: 4, rows: 2, halo: 10, catwalk: false, beam: false },
    dugout: DUGOUT,
    dugoutStyle: { walls: 'block', roof: 'flat', rail: 'padded', bench: 'padded', steps: true, cubbies: true, spareBats: 3, sign: 'painted', cooler: true, pad: '#9e2a2b' },
    bullpenStyle: { walls: 'padded', backstop: 'net', bench: 'padded', roof: false, sign: 'painted', lane: 'grass', glow: false, pad: '#9e2a2b' },
  },
  minorLeagues: {
    blurb: 'The field grows into the centre field plots: 269 ft lines, 361 ft to centre, covered grandstands down both lines, outfield bleachers and a video board.',
    field: {
      ...SANDLOT_FIELD,
      dirt: '#b8774a',
      infield: 'grass',
      fence: '#1a4a2e',
      padded: true,
      warningTrack: true,
      stripes: ['#5c9e46', '#4c8a3a'],
      net: '#22262b',
      netOpacity: 0.5,
      backstopBase: '#6e3a2c',
      post: '#22262b',
      pole: TALL_SCREEN_POLE,
    },
    shape: MINOR_SHAPE,
    spots: BOWL_SPOTS,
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
    pieces: MINOR_PARK,
    facilities: {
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
    lights: { height: 30, mast: 'monopole', columns: 5, rows: 3, halo: 14, catwalk: true, beam: false },
    dugout: DUGOUT,
    dugoutStyle: { walls: 'block', roof: 'flat', rail: 'padded', bench: 'padded', steps: true, cubbies: true, spareBats: 4, sign: 'painted', cooler: true, pad: '#1f5fa8' },
    bullpenStyle: { walls: 'padded', backstop: 'net', bench: 'padded', roof: true, sign: 'painted', lane: 'grass', glow: false, pad: '#1f5fa8' },
  },
  majorLeagues: {
    blurb: 'A full stadium on the blocks either side: 330 ft lines, 400 ft to centre, a lower deck, concourse and roofed upper deck, a giant video board and a walk-in hall of fame.',
    field: {
      ...SANDLOT_FIELD,
      infield: 'grass',
      fence: '#0f3b24',
      cap: '#f5d06a',
      padded: true,
      warningTrack: true,
      stripes: ['#5fa348', '#4a8b39'],
      net: '#1c2024',
      netOpacity: 0.55,
      backstopBase: '#2a2d31',
      post: '#22262b',
      pole: LIT_POLE,
    },
    shape: MAJOR_SHAPE,
    spots: MAJOR_SPOTS,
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
    pieces: [...MAJOR_BOWL, fenceScoreboard(MAJOR_SHAPE, 0, 7.5, 24, 12, 6, 'jumbo')],
    facilities: {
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
    lights: { height: 40, mast: 'lattice', columns: 7, rows: 4, halo: 19, catwalk: true, beam: true },
    dugout: DUGOUT,
    dugoutStyle: { walls: 'block', roof: 'flat', rail: 'padded', bench: 'padded', steps: true, cubbies: true, spareBats: 6, sign: 'lit', cooler: true, pad: '#14365e' },
    bullpenStyle: { walls: 'padded', backstop: 'net', bench: 'padded', roof: true, sign: 'lit', lane: 'grass', glow: false, pad: '#14365e' },
  },
  spaceLeagues: {
    blurb: 'A futuristic stadium grown out to 400 ft lines and 500 ft to centre round 110 ft bases, with a grass infield edged in light, glowing trims, a holographic board, a halo overhead and a launch pad on the far east plots.',
    field: {
      dirt: '#c0603a',
      infield: 'grass',
      edgeGlow: '#38f0ff',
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
      pole: GLOW_POLE,
    },
    shape: SPACE_SHAPE,
    spots: SPACE_SPOTS,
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
      ...SPACE_BOWL,
      fenceScoreboard(SPACE_SHAPE, 0, 7.5, 30, 15, 8, 'hologram'),
      { kind: 'halo', radius: 145, height: 60, z: 80 },
      { kind: 'rocket', x: 128, z: 30, path: LOT_Z.z0 },
      { kind: 'arch', x: 128, z: -13.5, width: 14, text: 'LAUNCH PAD' },
    ],
    facilities: {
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
    towers: SPACE_TOWERS,
    lights: { height: 48, mast: 'pylon', columns: 8, rows: 4, halo: 24, catwalk: true, beam: true },
    dugout: DUGOUT,
    dugoutStyle: { walls: 'block', roof: 'canopy', rail: 'glass', bench: 'pods', steps: true, cubbies: true, spareBats: 6, sign: 'hologram', cooler: false, pad: '#3b2a6e' },
    bullpenStyle: { walls: 'glass', backstop: 'glass', bench: 'padded', roof: true, sign: 'hologram', lane: 'grass', glow: true, pad: '#3b2a6e' },
  },
};

/** Where the lights switch box stands, in field space, whatever the tier. */
export const LIGHTS_SWITCH = { x: -12.5, z: -10.5 };
