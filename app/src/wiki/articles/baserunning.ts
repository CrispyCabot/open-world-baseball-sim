import { BAG_REACH, TOUCH_REACH } from '../../game/ballpark/fielding/diamond.js';
import { LANE_WIDTH, OVERRUN_LANE, PASS, RUNNER_SPEED, TAG_ATTEMPT, TAG_REACH, TROT_GAP } from '../../game/ballpark/fielding/FieldingPlay.js';
import { RUN_MARGIN } from '../../game/practiceGame/GameRunnerBot.js';
import { SPRINT_SPEED, WALK_SPEED } from '../../game/Player.js';
import { list, table, text } from '../blocks.js';
import { keyFor } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

const metres = (value: number) => `${value.toFixed(value < 1 ? 2 : 1)} m`;

export function baserunningArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  const sprint = touch ? 'Sprint' : keyFor(controls, 'sprint');
  const dive = touch ? 'Dive' : keyFor(controls, 'dive');
  return {
    id: 'baserunning',
    title: 'Baserunning',
    group: 'Ballpark',
    summary: 'Running the bases on your own feet: touching bags, tags, forces, tagging up and the home run trot.',
    keywords: ['baserunning', 'running', 'bases', 'touch', 'bag', 'tag', 'force out', 'tag up', 'retouch', 'overrun', 'baseline', 'passing', 'home run trot', 'slide'],
    sections: [
      {
        title: 'Running',
        blocks: [
          text(`The moment you hit the ball, in batting practice or a game, you drop the bat and run with your ordinary on-foot movement: walk at ${WALK_SPEED} m/s or hold ${sprint} for ${SPRINT_SPEED} m/s, scaled by your Speed stat, with the usual camera, which turns toward first as you leave the box. You can go anywhere on the field. ${dive} slides. The prompt says which bag is next and whether you are safe.`),
          text(`A bag counts when your feet come within ${metres(TOUCH_REACH)} of it, checked along your path so a sprint straight over it still counts. Bags count only in order: run past second without touching it and third and home do not count until you go back and touch second.`),
        ],
      },
      {
        title: 'The rules',
        blocks: [
          table(
            ['Rule', 'How it works'],
            [
              ['Tag', `Off a bag with a fielder holding the ball within ${metres(TAG_REACH)} of you, you are out.`],
              ['Force', `When you have to run (as the batter, or with every base behind you taken), you are out if the fielder holding the ball is within ${metres(BAG_REACH)} of the bag before you touch it. An out behind you lifts the force.`],
              ['Overrunning first', `After touching first you may run straight through it. You stay safe until you are more than ${metres(OVERRUN_LANE)} into fair ground, which counts as making for second.`],
              ['Tagging up', 'On a fly ball you must be touching your bag when it is caught. If you left early, go back and touch the bags you passed in reverse order, ending on the bag you started from, before the ball gets there, or a throw to that bag doubles you off.'],
              ['Baseline', `When a fielder with the ball comes within ${metres(TAG_ATTEMPT)} of you, your baseline runs from where you are to the bag you are making for. Leaving it by more than ${metres(LANE_WIDTH)} (3 feet) to dodge the tag is an out.`],
              ['Passing', `Getting more than ${metres(PASS)} ahead of the runner in front of you is an out.`],
              ['Sharing a bag', 'When two runners stand on one bag, it belongs to the one in front, and the other can be tagged.'],
            ],
          ),
          text(`A play ends as soon as the ball is back in a fielder's hand in the infield and every runner is standing on a bag. Bot runners run the base paths at about ${RUNNER_SPEED.toFixed(1)} m/s at an average Speed and take a base only when they would reach it ${RUN_MARGIN} s before the ball. The bot fielders chase, tag and cover where you really are.`),
        ],
      },
      {
        title: 'Home runs',
        blocks: [
          text(`Over the fence, you still round the bases and touch every one, home included, to finish the at-bat. Fielders stand and watch, nobody can be put out, and the runners ahead of you trot in, keeping ${TROT_GAP} m behind the runner in front. Your run and theirs count when each of you touches home.`),
        ],
      },
      {
        title: 'Batting practice and games',
        blocks: [
          list(
            `In batting practice all nine fielders play every ball, with the catcher hidden while you bat. After a play, walk back into the box to bat again. Press ${use} anywhere on the field to end the play, home run trots included, and go straight back to the box.`,
            `In a practice game or a season game, ${use} does nothing while the play is on, so you finish every play, trot included. Once the play is over, ${use} goes on as before.`,
          ),
        ],
      },
    ],
    related: ['batting', 'practice-game', 'seasons', 'on-foot'],
  };
}
