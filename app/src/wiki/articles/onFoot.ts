import { DEFAULT_STAT, STAT_NAMES } from '@owbs/shared';
import { GRAVITY, JUMP_LIFT } from '../../game/onFoot/leaps.js';
import { CROUCH_SPEED, SPRINT_SPEED, WALK_SPEED } from '../../game/Player.js';
import { list, table, text } from '../blocks.js';
import { keyFor, mph } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function onFootArticle({ controls, touch }: WikiContext): WikiArticle {
  const key = (action: Parameters<typeof keyFor>[1], button: string) => (touch ? button : keyFor(controls, action));
  const jumpHeight = (JUMP_LIFT * JUMP_LIFT) / (2 * GRAVITY);
  return {
    id: 'on-foot',
    title: 'On foot',
    group: 'Player',
    summary: 'Walking, sprinting, crouching, jumping, diving and riding on vehicles.',
    keywords: ['walk', 'run', 'sprint', 'crouch', 'jump', 'dive', 'ride', 'climb', 'parkour'],
    sections: [
      {
        title: 'Moving',
        blocks: [
          table(
            ['Move', 'Key', `Speed at ${STAT_NAMES.speed} ${DEFAULT_STAT}`],
            [
              ['Walk', touch ? 'The stick' : 'Movement keys', mph(WALK_SPEED)],
              ['Sprint', key('sprint', 'Run'), mph(SPRINT_SPEED)],
              ['Crouch', key('crouch', 'Crouch'), mph(CROUCH_SPEED)],
            ],
          ),
          text(`Every on-foot speed is multiplied by your ${STAT_NAMES.speed} stat, on the street as well as in the field and on the bases.`),
          text('You step up curbs and benches without jumping. Crouching shrinks you, and you stay crouched while something is overhead, so you can crawl through low gaps such as the tunnel in the plaza.'),
        ],
      },
      {
        title: 'Jump and dive',
        blocks: [
          text(`${key('jump', 'Jump')} jumps about ${jumpHeight.toFixed(2)} m straight up, carrying the speed you had. ${key('dive', 'Dive')} dives forward, slides and gets back up. Both are the same move everywhere you walk: in the city, inside buildings and in the field, where a dive catches line drives and a jump reaches over your head or over the outfield wall.`),
          text('They do nothing while driving, batting, pitching, training or at the board, where those keys mean something else.'),
        ],
      },
      {
        title: 'Riding on vehicles',
        blocks: [
          list(
            'You can climb onto a hood, a roof or a trailer and stand there while it moves; the vehicle carries you round its turns.',
            'A jump on a moving vehicle comes down on it, and stepping off keeps the speed you were carried at.',
            'A hard crash throws a rider off, and an explosion nearby knocks you off your feet.',
          ),
        ],
      },
    ],
    related: ['controls', 'stats', 'city'],
  };
}
