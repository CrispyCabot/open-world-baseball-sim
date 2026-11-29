import { STAT_NAMES } from '@owbs/shared';
import { list, text } from '../blocks.js';
import { keyFor } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function fieldingArticle({ controls, touch }: WikiContext): WikiArticle {
  const key = (action: Parameters<typeof keyFor>[1]) => (touch ? '' : ` (${keyFor(controls, action)})`);
  const use = touch ? 'Use' : keyFor(controls, 'use');
  return {
    id: 'fielding',
    title: 'Ground ball and fly ball practice',
    group: 'Ballpark',
    summary: 'Fielding at shortstop and in centre field: catching, diving, jumping and throwing.',
    keywords: ['fielding', 'ground ball', 'grounder', 'fly ball', 'catch', 'dive', 'jump', 'throw', 'shortstop', 'centre field', 'rob', 'home run', 'double play'],
    sections: [
      {
        title: 'How an attempt works',
        blocks: [
          text(`Ground ball practice (3) puts you at shortstop; fly ball practice (4) puts you in centre field. Bots pitch, bat, run the bases, catch and cover the other bases, and each attempt is played out to an OUT, SAFE or HOME RUN call at whichever base the play ends. Press ${use} to start the next attempt; walk away during the result to put the drill on hold, and ${use} away from the board resumes it.`),
          text('Every attempt starts from a different runner setup, so the right throw changes: to first, to the lead runner, or home. Covering infielders take the throw, and bots turn double plays and relays.'),
        ],
      },
      {
        title: 'Catching',
        blocks: [
          list(
            `Run with the movement keys and sprint${key('sprint')}.`,
            `Dive${key('dive')} along your run for a ball out of reach: anything in reach while you are in the air or sliding is caught, and you are up and ready to throw quickly.`,
            `Jump${key('jump')} for a ball over your head; your glove reaches higher in a jump. Jump right by the outfield wall and you plant a foot on it and reach over the top.`,
            'On a fly ball in the fly drill a circle on the ground marks where it will come down: be in it, or in the ball\'s way, to catch it.',
          ),
          text('A catch before the first bounce is an out, and a runner who strayed off their bag has to go back or be doubled off.'),
        ],
      },
      {
        title: 'Throwing',
        blocks: [
          list(
            `Manual (the default): the aim starts along the camera. ${touch ? 'Drag' : 'Move the mouse'} to turn it and to raise or lower it, then hold ${touch ? 'Throw' : 'left click'} to load power, which rises and falls, and let go to throw. Nothing corrects the throw for you.`,
            `Automatic: ${touch ? 'tap a fielder to throw to them' : 'put the sight on a fielder and click'}, and the throw goes to them accurately. Rings show who you can throw to.`,
          ),
          text('Switch between them with option 9 on the board\'s Difficulty screen.'),
        ],
      },
      {
        title: 'Difficulty',
        blocks: [
          list(
            'Ground balls: easier grounders come softer and straight at you; harder ones are faster and spread wider, with more line drives to dive or jump for.',
            'Fly balls: easier flies show a bigger catch circle sooner and stay up longer; harder ones land farther from you, with more home runs to rob at the wall and line drives and grounders to throw in.',
          ),
          text(`Your ${STAT_NAMES.speed} stat sets how fast you run and dive, and ${STAT_NAMES.strength} how hard you throw. A bigger park after a tier upgrade gives the drills deeper walls and a bigger infield.`),
        ],
      },
    ],
    related: ['ballpark', 'practice-game', 'on-foot'],
  };
}
