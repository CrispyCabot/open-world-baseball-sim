import { DEFAULT_AUDIO_SETTINGS } from '../../game/audio/settings.js';
import { list, table, text } from '../blocks.js';
import type { WikiArticle } from '../WikiArticle.js';

const percent = (level: number) => `${Math.round(level * 100)}%`;

export function soundArticle(): WikiArticle {
  const levels = DEFAULT_AUDIO_SETTINGS;
  return {
    id: 'sound',
    title: 'Sound',
    group: 'Basics',
    summary: 'The Sound tab: mute, the master volume and the effects, ambience and menu levels.',
    keywords: ['sound', 'audio', 'volume', 'mute', 'music', 'effects', 'ambience', 'menus', 'quiet', 'loud', 'speaker', 'headphones'],
    sections: [
      {
        title: 'The Sound tab',
        blocks: [
          text('The pause menu\'s Sound tab sets how loud the game is. Mute all sound silences everything at once and keeps your levels for when you turn it off. Each slider runs from 0 to 100 percent, and Reset to defaults puts them all back.'),
          table(
            ['Slider', 'What it covers', 'Default'],
            [
              ['Master', 'Everything at once', percent(levels.master)],
              ['Effects', 'Sounds of the world around you: engines, tyres, crashes, sirens, spike strips, the police helicopter, alarms and gunfire, and at the ballpark the pitch, the bat, the ball, gloves, runners and the umpire', percent(levels.effects)],
              ['Ambience', 'Background sound that sets the scene, such as the hum of nearby traffic, and the ballpark crowd, its cheers and groans, the organ and the scoreboard horn', percent(levels.ambience)],
              ['Menus', 'Buttons, tabs, menus opening and closing, money spent and earned, actions turned down, and the cues that come with a screen or a change in your wanted level (an arrest, bail, a car bought or fixed, a star cooling off)', percent(levels.ui)],
            ],
          ),
          text('Letting go of the Master or Menus slider plays a click at the new level.'),
        ],
      },
      {
        title: 'When the game is quiet',
        blocks: [
          list(
            'Sound starts with your first tap, click or key press: browsers and the Android app keep it off until then.',
            'While the game is paused, or a store, map or management screen is open, effects and ambience stop and only menu sounds play.',
            'Switching to another tab or app silences the game until you come back.',
          ),
        ],
      },
      {
        title: 'Where the levels are kept',
        blocks: [text('Sound levels are kept in this browser or on this phone, not in your save profile, so each device keeps its own.')],
      },
    ],
    related: ['controls', 'saving'],
  };
}
