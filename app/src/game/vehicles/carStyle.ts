import type { CarLook } from '@owbs/shared';
import type { BodyPart, Finish } from './BodyPart.js';
import type { VehicleSpec } from './VehicleSpec.js';

const KIT = '#26282b';
const CHROME = '#b9bec4';
const TINT_DARKNESS = { none: 0, light: 0.35, dark: 0.65, limo: 0.85 } as const;
const RIDE_OFFSET = { slammed: -0.08, low: -0.04, stock: 0, raised: 0.06, lifted: 0.13 } as const;

/** The highest top face among the solid parts over a stretch of the length. */
function topOver(parts: readonly BodyPart[], z0: number, z1: number): number {
  const tops = parts.filter((part) => part.finish !== 'headlight' && part.finish !== 'taillight' && part.finish !== 'glow').filter((part) => {
    const [a, b] = part.topZ ?? part.z;
    return a < z1 && b > z0;
  });
  return Math.max(0.5, ...tops.map((part) => part.y[1]));
}

function bottomOver(parts: readonly BodyPart[], z0: number, z1: number): number {
  const under = parts.filter((part) => part.finish === 'paint' || part.finish === 'dark').filter((part) => part.z[0] < z1 && part.z[1] > z0);
  return Math.min(0.6, ...under.map((part) => part.y[0]));
}

function mirrored(x: [number, number], part: Omit<BodyPart, 'x'>): BodyPart[] {
  return [
    { ...part, x },
    { ...part, x: [-x[1], -x[0]] },
  ];
}

/** Spoilers, bumpers, skirts and scoops sized to this body; kit pieces wear the accent colour, or a satin black. */
function kitParts(spec: VehicleSpec, look: CarLook): BodyPart[] {
  const { parts } = spec;
  const half = spec.length / 2;
  const side = spec.width / 2;
  const kit = (finish: Finish = 'dark') => ({ finish, color: look.accent ?? (finish === 'chrome' ? CHROME : KIT) });
  const kits: BodyPart[] = [];
  const deck = topOver(parts, -half, -half + 0.35);
  const lip = look.accent ? { finish: 'dark' as const, color: look.accent } : { finish: 'paint' as const };
  if (look.spoiler === 'lip') kits.push({ z: [-half + 0.02, -half + 0.18], y: [deck, deck + 0.05], x: [-side + 0.12, side - 0.12], topZ: [-half - 0.02, -half + 0.12], ...lip });
  if (look.spoiler === 'wing' || look.spoiler === 'tall') {
    const rise = look.spoiler === 'tall' ? 0.42 : 0.2;
    kits.push(...mirrored([side * 0.5, side * 0.5 + 0.05], { z: [-half + 0.12, -half + 0.22], y: [deck - 0.02, deck + rise], ...kit() }));
    kits.push({ z: [-half - 0.02, -half + 0.34], y: [deck + rise, deck + rise + 0.04], x: [-side + 0.04, side - 0.04], topZ: [-half - 0.02, -half + 0.3], ...kit() });
    kits.push(...mirrored([side - 0.06, side - 0.04], { z: [-half - 0.02, -half + 0.34], y: [deck + rise - 0.08, deck + rise + 0.1], ...kit() }));
  }
  const nose = bottomOver(parts, half - 0.4, half);
  const hood = topOver(parts, half - 0.9, half - 0.4);
  if (look.front === 'splitter') kits.push({ z: [half - 0.25, half + 0.1], y: [nose - 0.035, nose + 0.005], x: [-side + 0.06, side - 0.06], ...kit() });
  if (look.front === 'bullBar') {
    const top = Math.max(nose + 0.35, hood - 0.05);
    kits.push(...mirrored([side * 0.42, side * 0.42 + 0.06], { z: [half + 0.04, half + 0.11], y: [nose, top], ...kit('chrome') }));
    for (const y of [nose + 0.12, top - 0.06]) kits.push({ z: [half + 0.04, half + 0.11], y: [y, y + 0.06], x: [-side * 0.5, side * 0.5], ...kit('chrome') });
  }
  if (look.skirts) {
    const rear = Math.min(...spec.rearAxles) + spec.wheelRadius + 0.08;
    const front = spec.frontAxle - spec.wheelRadius - 0.08;
    if (front > rear) {
      const sill = bottomOver(parts, rear, front);
      kits.push(...mirrored([side - 0.03, side + 0.035], { z: [rear, front], y: [sill - 0.04, sill + 0.1], ...kit() }));
    }
  }
  if (look.hood !== 'none') {
    const z: [number, number] = [half - 1.05, half - 0.55];
    const topZ: [number, number] = [half - 1.05, half - 0.72];
    const spans: [number, number][] = look.hood === 'twin' ? [[-0.42, -0.2], [0.2, 0.42]] : [[-0.24, 0.24]];
    for (const x of spans) kits.push({ z, y: [hood - 0.01, hood + 0.08], x, topZ, ...kit() });
  }
  return kits;
}

export function rideLift(look: CarLook): number {
  return RIDE_OFFSET[look.ride];
}

/** How far the glass is darkened towards black, 0 to 1. */
export function glassTint(look: CarLook): number {
  return TINT_DARKNESS[look.tint];
}

/** The box-built pieces the player adds on top of the model: the kit at the ride height, and the underglow. */
export function addOnParts(spec: VehicleSpec, look: CarLook): BodyPart[] {
  const lift = rideLift(look);
  const parts = kitParts(spec, look).map((part): BodyPart => ({ ...part, y: [part.y[0] + lift, part.y[1] + lift] }));
  if (look.underglow) parts.push({ z: [-spec.length / 2 + 0.45, spec.length / 2 - 0.45], y: [0.02, 0.03], x: [-spec.width / 2 + 0.2, spec.width / 2 - 0.2], finish: 'glow', color: look.underglow });
  return parts;
}

/** Whether the wheels are the spoked sport kind, from the spec unless the look picks a style. */
export function sportWheels(spec: VehicleSpec, look: CarLook): boolean {
  return look.wheels === 'stock' ? !!spec.sportWheels : look.wheels === 'sport';
}
