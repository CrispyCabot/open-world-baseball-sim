import type { SwingSnapshot } from '../batting/SwingSnapshot.js';
import { nextSwingId } from '../batting/swingId.js';
import type { BatShape } from './BatShape.js';
import { BALL_RADIUS } from './flight.js';
import { PERFECT_TIMING, TIMING_WINDOW } from './swing.js';
import type { SwingInput } from './SwingInput.js';
import { ZONE } from './zone.js';

const FRAME = { left: -0.6, right: 0.6, bottom: 0.18, top: 1.42 };
const STEPS = 16;
const mm = (value: number) => Math.round(value * 1000) / 1000;

/** Field x runs to the catcher's left, so screen x is its negative and the barrel's tip points right. */
function outline(shape: BatShape, x: number, y: number, from: number, to: number): [number, number][] {
  const along = Array.from({ length: STEPS + 1 }, (_, n) => from + ((to - from) * n) / STEPS);
  const top = along.map((s): [number, number] => [mm(x + s), mm(y + shape.radius(s))]);
  const bottom = along.map((s): [number, number] => [mm(x + s), mm(y - shape.radius(s))]).reverse();
  return [...top, ...bottom];
}

/** The snapshot of a swing at the plate from the same input the contact model got. */
export function plateSnapshot({ ball, aim, timing, power, bat }: Pick<SwingInput, 'ball' | 'aim' | 'timing' | 'power' | 'bat'>, contact: boolean): SwingSnapshot {
  const x = -aim.x;
  return {
    id: nextSwingId(),
    frame: FRAME,
    zone: { left: -ZONE.right, right: -ZONE.left, bottom: ZONE.bottom, top: ZONE.top },
    ball: [mm(-ball.x), mm(ball.y)],
    ballRadius: BALL_RADIUS,
    sweetSpot: [mm(x), mm(aim.y)],
    barrel: outline(bat, x, aim.y, bat.hands, bat.tip),
    handle: outline(bat, x, aim.y, bat.knob, bat.hands),
    power: Math.round(power * 100) / 100,
    timing: Math.round(timing * 1000) / 1000,
    window: TIMING_WINDOW,
    perfect: PERFECT_TIMING,
    contact,
  };
}
