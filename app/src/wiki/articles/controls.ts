import { ACTION_LABELS, ACTIONS } from '@owbs/shared';
import { PITCH_MENU } from '../../game/ballpark/pitching/tuning.js';
import { FIXED_CONTROLS } from '../../ui/fixedControls.js';
import { list, table, text } from '../blocks.js';
import { keyFor, keysFor } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';
import type { WikiSection } from '../WikiSection.js';

export function controlsArticle({ controls, touch }: WikiContext): WikiArticle {
  const key = (action: Parameters<typeof keyFor>[1]) => keyFor(controls, action);
  const keyboard: WikiSection = {
    title: 'Your key bindings',
    blocks: [
      text('These are the keys bound in this game right now. Change them in the pause menu\'s Controls tab (up to three keys per action); they are saved with your profile.'),
      table(
        ['Action', 'Keys'],
        ACTIONS.map((action) => [ACTION_LABELS[action], keysFor(controls, action)]),
      ),
      text(`Mouse sensitivity is ${controls.mouseSensitivity.toFixed(1)} and looking up and down is ${controls.invertY ? 'inverted' : 'not inverted'}.`),
    ],
  };
  const fixed: WikiSection = {
    title: 'Fixed inputs',
    blocks: [
      text('These cannot be rebound.'),
      table(
        ['Input', 'What it does'],
        FIXED_CONTROLS.map(([input, action]) => [input, action]),
      ),
      text('While batting the mouse aims the bat; while pitching it steers the aim; with the ball in hand in the field it aims the throw.'),
      text(`The number keys also pick a pitch on the mound: ${PITCH_MENU.map((pitch) => `${pitch.key} ${pitch.label}`).join(', ')}.`),
    ],
  };
  const touchControls: WikiSection = {
    title: 'Touch controls',
    blocks: [
      text('On a touch screen the game shows its own buttons, and every one of them works while another finger is down.'),
      list(
        'The stick at the bottom left walks, or steers and drives when in a vehicle.',
        'Drag anywhere else to look around (and to aim while batting, pitching or throwing).',
        'Run and Crouch are toggles. In a vehicle with a boost, Run becomes a held Boost button.',
        'Use does what the prompt says: get in or out, pick up the bat, open the board, start the next ball.',
        'Jump and Dive appear wherever they work on foot.',
        'Steal appears where something can be stolen, and Shoot while the gun is out.',
        'Brake is held while driving, and Lights switches the headlights on or off (lit while they are on).',
        'Swing is held to load a swing while batting or training; on the mound it becomes Pitch. In the field, Throw is held for power in manual throwing; in automatic throwing tap a fielder to throw to them.',
        'The top bar has Map, Minimap, Day or Night, and Pause chips.',
      ),
    ],
  };
  const context: WikiSection = {
    title: 'What the keys do where',
    blocks: [
      text('The same keys mean different things depending on what you are doing.'),
      list(
        `On foot: move, ${key('sprint')} to sprint, ${key('crouch')} to crouch (held), ${key('jump')} to jump, ${key('dive')} to dive, ${key('use')} to use whatever the prompt shows, ${key('steal')} to steal what the prompt offers, and left click to shoot while the gun is out.`,
        `Driving: forward and back are throttle and brake (reverse once stopped), left and right steer, ${key('handbrake')} is the handbrake for drifting, ${key('headlights')} switches the headlights on or off, and ${key('sprint')} boosts in a car that has a boost.`,
        `At the board: number keys pick an option, ${key('use')} or Esc closes it.`,
        'Batting: the mouse aims, hold left click to load power and let go to swing.',
        `Anywhere: ${key('map')} opens the city map, ${key('minimap')} hides or shows the minimap, ${key('night')} jumps to day or night, Esc pauses or closes the open screen.`,
      ),
      text('Jump and dive only work on foot, indoors and in the field. While driving, batting, pitching, training or at the board their keys keep their other meaning, such as the handbrake.'),
    ],
  };
  return {
    id: 'controls',
    title: 'Controls',
    group: 'Basics',
    summary: 'Every key and button, read from your own bindings.',
    keywords: ['keys', 'keyboard', 'mouse', 'bindings', 'rebind', 'touch', 'buttons', 'phone'],
    sections: touch ? [touchControls, context, keyboard, fixed] : [keyboard, fixed, context, touchControls],
    related: ['on-foot', 'driving', 'map'],
  };
}
