import { OFF_THE_BAT } from '../../game/ballpark/fielding/FieldingPlay.js';
import { RUN_MARGIN } from '../../game/practiceGame/GameRunnerBot.js';
import { ON_DECK_FAR, ON_DECK_WAIT } from '../../game/practiceGame/PracticeGame.js';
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
  return {
    id: 'practice-game',
    title: 'The practice game',
    group: 'Ballpark',
    summary: `A ${INNINGS} inning game against a team of bots, playing any position but catcher.`,
    keywords: ['game', 'practice game', 'innings', 'position', 'team', 'score', 'bots', 'baserunning', 'play entire game', 'scoreboard', 'tag up', 'sacrifice fly', 'double play', 'force out', 'cutoff', 'relay', 'dugout', 'on deck', 'batter\'s box', 'your turn', 'catcher', 'foul tip', 'foul out', 'catch circle', 'power meter'],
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
            'When your team comes in to bat and you are not up, you are moved onto the floor of the home dugout on the first base side (or where it would stand before dugouts are built), facing the field, free to walk about. You go back there too after your own at-bat or time on the bases ends.',
            `When your turn at bat comes, whether every pitch is played or the rest is simulated, the game stops and waits for you: the call and the prompt say you are up, the organ plays, and the batter's box lights up with an arrow over it. Walk into the box and your at-bat starts, just as stepping in does in batting practice. If you are more than ${ON_DECK_FAR} m from the plate, or still have not come up after ${ON_DECK_WAIT} s, ${use} takes you to the on-deck circle a few steps from the box; otherwise the game keeps waiting as long as you like.`,
            'Walking out of the box between pitches steps out; walk back in to face the next pitch. After a foul ball, walk back into the box for the next one.',
            `After a play, a walk or a strikeout, press ${use} to go on. Walk off to put the game on hold, and ${use} away from the board picks it back up.`,
          ),
        ],
      },
      {
        title: 'Baserunning',
        blocks: [
          text('After contact you run the bases on your own feet, anywhere you like, and a bag counts once you step on it (see Baserunning). The bots field, cover and tag against where you really are. On a home run you round all four bases to finish the at-bat while the fielders stand down.'),
          text(`${use} does nothing while a play is on, so every play is run out, home run trots included. Bot runners take a base only when they would reach it ${RUN_MARGIN} s before the ball could, counting where the ball is, who can get to it and how long the throws take, including a relay. On a fly they wait on the bag when a catch there would still let them tag up and advance, and stray off it otherwise.`),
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
            'A hit counts when the batter reaches safely on a ball nobody caught and no runner was forced out; a batter thrown out stretching a hit still gets the hit for the bases reached. Over the fence is a home run: everyone on base scores as they touch home, you included once you have rounded the bases.',
            'On the play that makes the third out, runs count only if they scored before it, and none count when the third out is a force or the batter out before reaching first.',
            `No glove can get to a batted ball in its first ${OFF_THE_BAT} s, so a foul tip or a foul straight back past the catcher is just a foul ball. A foul pop-up that someone gets under before it lands is a foul out.`,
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
    related: ['ballpark', 'seasons', 'baserunning', 'batting', 'pitching', 'fielding'],
  };
}
