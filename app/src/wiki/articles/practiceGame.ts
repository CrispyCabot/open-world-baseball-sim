import { RUNNER_SPEED } from '../../game/ballpark/fielding/FieldingPlay.js';
import { RUN_MARGIN } from '../../game/practiceGame/GameRunnerBot.js';
import { SEASON_INNINGS } from '@owbs/shared';
import { INNINGS } from '../../game/practiceGame/GameScore.js';
import { PLAYABLE, POSITION_NAMES, SHORT_NAMES } from '../../game/practiceGame/lineup.js';
import { list, table, text } from '../blocks.js';
import { keyFor } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function practiceGameArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  const entireKey = PLAYABLE.length + 1;
  const advance = touch ? 'Advance' : keyFor(controls, 'forward');
  const back = touch ? 'Back' : keyFor(controls, 'back');
  return {
    id: 'practice-game',
    title: 'The practice game',
    group: 'Ballpark',
    summary: `A ${INNINGS} inning game against a team of bots, playing any position but catcher.`,
    keywords: ['game', 'practice game', 'innings', 'position', 'team', 'score', 'bots', 'baserunning', 'play entire game', 'scoreboard', 'tag up', 'sacrifice fly', 'double play', 'force out', 'cutoff', 'relay', 'dugout', 'catcher', 'catch circle', 'power meter'],
    sections: [
      {
        title: 'Starting a game',
        blocks: [
          text(`Pick Play a practice game (8) on the board, then your position. A bot always catches, and bots fill the rest of both teams. ${entireKey} toggles Play entire game and 0 goes back. Starting a game stops any practice; it runs on practice time until you own the ballpark.`),
          table(
            ['Key', 'Position'],
            PLAYABLE.map((position, index) => [index + 1, `${POSITION_NAMES[position]} (${SHORT_NAMES[position]})`]),
          ),
        ],
      },
      {
        title: 'Playing',
        blocks: [
          list(
            'Your team is the home team, and the visitors bat first.',
            'You take every one of your own at-bats exactly as in batting practice, against a bot pitcher at your batting difficulty: the bat over the strike zone to aim, the power meter beside it, the pitch marker, and the swing panel with your timing after each swing. After contact you run the bases yourself (see Baserunning).',
            'In the field, a fly ball shows the same catch circle where it will come down as fly ball practice, sized and timed by your fly ball difficulty: be in it, or in the ball\'s way, to catch it.',
            'As the pitcher you throw every pitch, with the controls of pitching practice at your pitching difficulty, then field the ball if it comes to you.',
            'With Play entire game on, every pitch is played live and you field every ball. Off, the rest of the game is simulated a plate appearance at a time, with each call shown, until a ball comes your way; that play is then replayed live. Every pitch while you are on base is played live too.',
            'While you bat, the visitors\' catcher is hidden so it never blocks your view of the pitch; it still catches every pitch and shows again once you run or field.',
            'When your team comes in to bat and you are not up, you are moved to the home dugout on the first base side (or where it would stand before dugouts are built), facing the field, free to walk about. When your turn comes you are taken to the plate. You go back there too after your own at-bat or time on the bases ends.',
            `After a play, a walk or a strikeout, press ${use} to go on. Walk off to put the game on hold, and ${use} away from the board picks it back up.`,
          ),
        ],
      },
      {
        title: 'Baserunning',
        blocks: [
          text(`Runners run the bag-to-bag base paths at about ${RUNNER_SPEED.toFixed(1)} m/s at an average Speed stat, faster or slower with Speed, and round each bag without stopping when they go on. A play is only over once the ball is back in the infield in a fielder's hand and every runner is standing on a bag, so a ball to the wall is chased down and thrown in before anyone stops.`),
          table(
            ['Control', 'On the bases'],
            [
              [advance, 'Take the next base; press again while running for one more'],
              [back, 'Stop at the next base instead of going on, or go back to the last base you touched (and retouch it after a catch)'],
            ],
          ),
          list(
            'As the batter you run to first by yourself. A forced runner goes as soon as the ball is on the ground, and a runner still at their lead steps back when a fly is caught. Every other base is your call.',
            'On a fly ball, stay on the bag to tag up: once it is caught you may run, and a run that beats the throw home with fewer than two outs is a sacrifice fly. Leave early or stray too far and a throw to your base doubles you off. A run never counts if you have not retouched.',
            'Stop between bases and the fielder with the ball comes at you to tag you; run to a bag to get out of it.',
            `Bot runners decide the same way, by timing alone: they take a base only when they would reach it ${RUN_MARGIN} s before the ball could, counting where the ball is, who can get to it and how long the throws take, including a relay. On a fly they wait on the bag when a catch there would still let them tag up and advance, and stray off it otherwise.`,
          ),
        ],
      },
      {
        title: 'Fielders and throws',
        blocks: [
          list(
            'Fielders physically chase the ball, then throw where an out can still be made: the lead runner they can beat, so ground balls with a runner on first and fewer than two outs turn into double plays (short to second to first, or second to short to first).',
            'With no out to make, an outfielder throws the ball in to the base ahead of the lead runner, which is second on a single with the bases empty. When the throw is too long to make on a line, the free middle infielder goes out between the ball and second as the cutoff man and relays it.',
            'A run that can be stopped at home gets a throw home. A fielder covering a bag catches the throw and steps on it for a force, or tags a runner who is still off it.',
            'When you field, you throw it in yourself, manually or by picking the fielder to throw to, and the play waits for the ball to come back in. Bots make every play you are not in. In a practice game every bot plays to the same average stats; in a season game each one plays to their own ratings.',
          ),
        ],
      },
      {
        title: 'Scoring',
        blocks: [
          list(
            'Force outs, tag outs, doubled-off runners, double and triple plays, and extra-base hits all come from where the runners and the ball actually were.',
            'A hit counts when the batter reaches safely on a ball nobody caught and no runner was forced out; a batter thrown out stretching a hit still gets the hit for the bases reached. Over the fence is a home run and everyone scores.',
            'On the play that makes the third out, runs count only if they scored before it, and none count when the third out is a force or the batter out before reaching first.',
          ),
        ],
      },
      {
        title: 'Scoreboard',
        blocks: [
          text('The board on screen shows the line score by inning with runs and hits, the balls, strikes and outs, the bases, the half inning and who is up. Every scoreboard in the park (High School and up) shows the same game live: runs by inning, R and H for each team, a dot by the team batting, lights for balls, strikes and outs, and TOP or BOT with the inning, then FINAL once the game is over. Between games the park boards go back to their own look.'),
        ],
      },
      {
        title: 'The end',
        blocks: [
          text(`There are no extra innings: a game level after ${INNINGS} innings is a tie, and the bottom of the last inning is skipped when the home team already leads. End it at the board at any time to see the final score. The practice game pays nothing and is not saved.`),
          text(`Once you own the ballpark, season games (board option 7, or the Team tab) are played the same way, but over ${SEASON_INNINGS} innings with extra innings, against a rated bot team and with your own rated team round you. The scoreboards then show the last ${SEASON_INNINGS} innings played. See Seasons and championships.`),
        ],
      },
    ],
    related: ['ballpark', 'seasons', 'batting', 'pitching', 'fielding'],
  };
}
