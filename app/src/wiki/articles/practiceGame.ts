import { INNINGS } from '../../game/practiceGame/GameScore.js';
import { PLAYABLE, POSITION_NAMES, SHORT_NAMES } from '../../game/practiceGame/lineup.js';
import { list, table, text } from '../blocks.js';
import { keyFor } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function practiceGameArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  const entireKey = PLAYABLE.length + 1;
  return {
    id: 'practice-game',
    title: 'The practice game',
    group: 'Ballpark',
    summary: `A ${INNINGS} inning game against a team of bots, playing any position but catcher.`,
    keywords: ['game', 'practice game', 'innings', 'position', 'team', 'score', 'bots', 'baserunning', 'play entire game', 'scoreboard', 'dugout', 'catcher', 'catch circle', 'power meter'],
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
            'You take every one of your own at-bats exactly as in batting practice, against a bot pitcher at your batting difficulty: the bat over the strike zone to aim, the power meter beside it, the pitch marker, and the swing panel with your timing after each swing. After contact a bot runs the bases for you.',
            'In the field, a fly ball shows the same catch circle where it will come down as fly ball practice, sized and timed by your fly ball difficulty: be in it, or in the ball\'s way, to catch it.',
            'As the pitcher you throw every pitch, with the controls of pitching practice at your pitching difficulty, then field the ball if it comes to you.',
            'With Play entire game on, every pitch is played live and you field every ball. Off, the rest of the game is simulated a plate appearance at a time, with each call shown, until a ball comes your way; that play is then replayed live.',
            'While you bat, the visitors\' catcher is hidden so it never blocks your view of the pitch; it still catches every pitch and shows again once you run or field.',
            'When your team comes in to bat and you are not up, you are moved to the home dugout on the first base side (or where it would stand before dugouts are built), facing the field, free to walk about. When your turn comes you are taken to the plate. You go back there too after your own at-bat or time on the bases ends.',
            `After a play, a walk or a strikeout, press ${use} to go on. Walk off to put the game on hold, and ${use} away from the board picks it back up.`,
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
        ],
      },
    ],
    related: ['ballpark', 'batting', 'pitching', 'fielding'],
  };
}
