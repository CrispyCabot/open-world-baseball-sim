import { z } from 'zod';

export const ACTIONS = [
  'forward',
  'back',
  'left',
  'right',
  'sprint',
  'jump',
  'handbrake',
  'headlights',
  'crouch',
  'dive',
  'use',
  'steal',
  'minimap',
  'map',
  'night',
] as const;
export type Action = (typeof ACTIONS)[number];

export const ACTION_LABELS: Record<Action, string> = {
  forward: 'Walk forward or throttle; take the next base',
  back: 'Walk back or brake; stop or go back a base',
  left: 'Walk or steer left',
  right: 'Walk or steer right',
  sprint: 'Sprint, or boost in the super car',
  jump: 'Jump',
  handbrake: 'Handbrake and drift',
  headlights: 'Headlights on or off while driving',
  crouch: 'Crouch (hold)',
  dive: 'Dive',
  use: 'Use: drive, bat, board, next ball',
  steal: 'Steal: shoplift an item or a showroom car',
  minimap: 'Minimap on or off',
  map: 'Open or close the city map',
  night: 'Day or night',
};

const keyCodes = z.array(z.string().min(1).max(32)).max(3);

export const controlsSchema = z.object({
  keys: z.object({
    forward: keyCodes,
    back: keyCodes,
    left: keyCodes,
    right: keyCodes,
    sprint: keyCodes,
    jump: keyCodes,
    handbrake: keyCodes,
    headlights: keyCodes.default(['KeyH']),
    crouch: keyCodes,
    dive: keyCodes.default(['KeyQ']),
    use: keyCodes,
    steal: keyCodes.default(['KeyT']),
    minimap: keyCodes,
    map: keyCodes.default(['KeyG']),
    night: keyCodes,
  }),
  mouseSensitivity: z.number().min(0.2).max(3),
  invertY: z.boolean(),
});
export type Controls = z.infer<typeof controlsSchema>;

export const DEFAULT_CONTROLS: Controls = {
  keys: {
    forward: ['KeyW', 'ArrowUp'],
    back: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
    sprint: ['ShiftLeft', 'ShiftRight'],
    jump: ['Space'],
    handbrake: ['Space'],
    headlights: ['KeyH'],
    crouch: ['KeyC'],
    dive: ['KeyQ'],
    use: ['KeyE', 'KeyF'],
    steal: ['KeyT'],
    minimap: ['KeyM'],
    map: ['KeyG'],
    night: ['KeyN'],
  },
  mouseSensitivity: 1,
  invertY: false,
};
