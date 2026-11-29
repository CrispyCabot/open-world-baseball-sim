import { DEFAULT_DIFFICULTY, MAX_DIFFICULTY, MIN_DIFFICULTY, STAT_NAMES } from '@owbs/shared';
import { batScale, chargeTime, fastballSpeed } from '../../game/ballpark/difficulty.js';
import { list, table, text } from '../blocks.js';
import { keyFor, mph, times } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

const LEVELS = [MIN_DIFFICULTY, DEFAULT_DIFFICULTY, 50, 75, MAX_DIFFICULTY];

export function battingArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  const swing = touch ? 'Swing' : 'left click';
  const aim = touch ? 'Drag' : 'Move the mouse';
  return {
    id: 'batting',
    title: 'Batting practice',
    group: 'Ballpark',
    summary: 'Taking your stance, aiming and timing the swing, and what the batting difficulty changes.',
    keywords: ['batting', 'hitting', 'swing', 'home run', 'pitch', 'fastball', 'curveball', 'changeup', 'timing', 'power', 'stance', 'strike zone', 'defence', 'fielders'],
    sections: [
      {
        title: 'Starting',
        blocks: [
          text(`Pick Batting practice (2) on the board, take the bat from the rack with ${use} and walk into the right-handed batter's box. You lock into a stance and the camera moves to the catcher's eye, looking straight down the pitch line. Walk away to step out again.`),
        ],
      },
      {
        title: 'Swinging',
        blocks: [
          list(
            `${aim} to aim the bat over the strike zone; the bat outline on screen is the part that hits the ball.`,
            `Hold ${swing} to load power. The meter beside the zone rises to full, falls back and keeps cycling while you hold, so let go near the top.`,
            'The swing comes through just after you let go: timing it to the pitch matters as much as where you aim. Early swings pull the ball, late ones push it the other way.',
            'A taken or missed pitch is called with its speed and kind. After each pitch the bat goes back to the middle of the zone and the meter empties.',
          ),
          text('After every swing a panel at the right edge shows where the ball met the bat, the power and how early or late you were against the timing window. A long drive is called out with its distance and exit speed, and a home run sets off fireworks over the fence.'),
          text(`Your ${STAT_NAMES.strength} stat sets how hard the bat comes through, so how far the ball goes, and ${STAT_NAMES.contact} makes the bat bigger on top of the difficulty's size.`),
        ],
      },
      {
        title: 'Playing it out',
        blocks: [
          text(`A full team of bots fields every ball you put in play, with the catcher hidden while you bat. The moment you make contact the bat drops at the plate and you run it out on your own feet (see Baserunning); the play ends just as in a game, with the call shown. Walk back into the box to bat again, or press ${use} anywhere on the field to end the play at once and go straight back to the box, which also skips a home run trot.`),
        ],
      },
      {
        title: 'Difficulty',
        blocks: [
          text('Easier batting throws slower pitches, almost all fastballs down the middle, and hands you a bigger bat that loads more slowly. Harder batting mixes in curveballs and changeups, works the corners and throws chase pitches, with a regular bat.'),
          table(
            ['Difficulty', 'Fastball', 'Bat size', 'Load to full power'],
            LEVELS.map((level) => [level, mph(fastballSpeed(level)), times(batScale(level)), `${chargeTime(level).toFixed(2)} s`]),
          ),
        ],
      },
    ],
    related: ['ballpark', 'baserunning', 'stats', 'practice-game'],
  };
}
