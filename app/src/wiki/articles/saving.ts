import { MAX_PROFILES, OFFLINE_CAP_SECONDS } from '@owbs/shared';
import { AUTOSAVE_MS } from '../../account/autosave.js';
import { list, text } from '../blocks.js';
import { duration } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';

export function savingArticle(): WikiArticle {
  return {
    id: 'saving',
    title: 'Saving and profiles',
    group: 'Basics',
    summary: 'Accounts, save profiles, autosave and what a save keeps.',
    keywords: ['save', 'load', 'profile', 'autosave', 'account', 'sign in', 'continue', 'new game', 'delete', 'rename', 'cloud'],
    sections: [
      {
        title: 'Accounts',
        blocks: [
          text('Playing needs no account, but without one the game starts over on every refresh. Signing in keeps your games as save profiles that you can pick up on any device, the website and the Android app alike. Save while signed out asks you to sign in first, then saves.'),
          text('Delete your account, at the bottom of the Profiles tab or at /delete-account on the website, deletes every profile and your sign-in for good. The same account signs in to every chrisbridewell.dev app, so it is deleted from all of them.'),
        ],
      },
      {
        title: 'Profiles',
        blocks: [
          text(`You can keep up to ${MAX_PROFILES} profiles, each holding one game. The pause menu's Profiles tab lists them with their mode, money and play time.`),
          list(
            'Save, on the Paused tab, saves to the profile in use, or makes one called Default when you have none.',
            'Save as new puts the game in a fresh profile with the name you give it.',
            'Switch to this loads another profile in place of the game you are playing.',
            'Rename and Delete do what they say; delete asks again, and the profile in use cannot be deleted.',
            'A profile keeps the game mode it was made with: you can only save over profiles of the same mode.',
          ),
          text('On Home, Continue picks up where you were, Load offers the last profile you used, All profiles lists them all, and New game starts a fresh, unsaved game in the mode you pick.'),
        ],
      },
      {
        title: 'Autosave',
        blocks: [
          text(`Autosave is on for every new profile and can be turned off per profile. It saves every ${duration(AUTOSAVE_MS / 1000)} while you play, and also when you pause, go Home, switch profiles or leave the page.`),
        ],
      },
      {
        title: 'What a save keeps',
        blocks: [
          list(
            'Your money, game mode, stats, look and controls, and your career home runs and longest home run.',
            'The seed of your city, so the profile always loads the same random city.',
            'Everything you own: the ballpark with its tier, plots and facilities, stores with their stock and upgrades, your cars (the starter car, the ones you bought or claimed in your garage) and how they look, the super car, your homes with their tiers, and the pizza job.',
            'Your practice time, each practice\'s difficulty and the throwing mode.',
            'Where you are, the vehicle you are in, and the vehicles you have driven or hit, damage included.',
            'The time of day.',
          ),
          text(`Your cars are saved with their colour and look, along with which parked cars you stole. Traffic, cars that pulled over out of traffic, tow trucks, waypoints, a practice game in progress and the time accelerator's speed are not saved. Owned stores keep selling while you are away, for up to ${duration(OFFLINE_CAP_SECONDS)}; concession stands only sell during a season or playoff game. Your team's momentum is saved with the team.`),
        ],
      },
    ],
    related: ['game-modes', 'owning-stores', 'controls'],
  };
}
