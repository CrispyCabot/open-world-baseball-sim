/** Inputs that cannot be rebound: the key or button, then what it does. */
export const FIXED_CONTROLS: readonly (readonly [string, string])[] = [
  ['Mouse', 'Look around'],
  ['Left click', 'Hold to load a swing, let go to swing'],
  ['1 to 9', 'Pick an option on the board'],
  ['Wheel', 'Zoom the camera'],
  ['Esc', 'Pause, or close any screen'],
];
