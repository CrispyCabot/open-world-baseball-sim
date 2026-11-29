import {
  FACILITIES,
  FACILITY_MIN_TIER,
  FACILITY_NAMES,
  FACILITY_NEEDS,
  FACILITY_PRICES,
  PLOTS,
  PLOT_NAMES,
  PLOT_PRICES,
  STADIUM_TIERS,
  TIER_NAMES,
  TIER_PLOTS,
  TIER_PRICES,
  formatMoney,
  plotTier,
  type Facility,
} from '@owbs/shared';
import { FOUL_ANGLE, feet, shapeReach } from '../../game/ballpark/field.js';
import { TIER_LOOKS } from '../../game/ballpark/management/tiers.js';
import { list, table, text } from '../blocks.js';
import { keyFor } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

const FACILITY_TEXT: Record<Facility, string> = {
  lights: 'Light towers round the field that grow with every tier, from wooden poles at the sandlot to lattice and pylon towers with night beams at the top, and a switch box just past the backstop on the first base side.',
  dugouts: 'A walk-in dugout on each side of the infield, each with a bat in its rack.',
  weightRoom: 'A walk-in building in foul ground down the third base line with a bench press (Strength) and a treadmill (Speed). Free to use.',
  battingCages: 'Netted cages in foul ground down the first base line for training Contact. Free to use.',
  executiveOffices: 'An office building past the right-center fence with a room you can walk into, and a desk there that opens the Team tab.',
  autoLights: 'Switches the lights on at dusk and off at dawn by itself; the switch box still works in between. Builds nothing.',
  bullpen: 'A walled lane past the outfield fence with a regulation mound, a plate and a bot catcher, for training Control. Free to use.',
};

export function managementArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  const hallTiers = STADIUM_TIERS.filter((tier) => TIER_LOOKS[tier].pieces.some((piece) => piece.kind === 'hall'));
  const firstHall = hallTiers[0];
  return {
    id: 'management',
    title: 'Ballpark management',
    group: 'Ballpark',
    summary: 'Stadium tiers, the plots the park grows into, and its facilities.',
    keywords: ['championship', 'team tab', 'stadium', 'tier', 'upgrade', 'sandlot', 'high school', 'college', 'minor leagues', 'major leagues', 'space leagues', 'plot', 'facility', 'lights', 'dugout', 'bullpen', 'offices', 'hall of fame', 'career', 'sell first'],
    sections: [
      {
        title: 'Opening it',
        blocks: [text('Once you own the ballpark, option 9 on the board opens Ballpark Management. Its Ballpark tab shows the tier ladder, what the next tier needs and every facility, and its Team tab runs your team and its season (see Your team). Close or Esc goes back to play.')],
      },
      {
        title: 'Stadium tiers',
        blocks: [
          text('Tiers are bought in order. Each one rebuilds the park with a bigger field, stands and a fancier look, and the fence distances are painted on the outfield wall. Buying a tier that changes the infield size stops any practice in progress. In Standard, your team must first win the current tier\'s championship (see Seasons and championships); Sandbox has no such gate.'),
          table(
            ['Tier', 'Cost', 'Plots needed', 'Bases', 'Center field', 'Foul poles'],
            STADIUM_TIERS.map((tier) => {
              const shape = TIER_LOOKS[tier].shape;
              const plots = TIER_PLOTS[tier];
              return [
                TIER_NAMES[tier],
                TIER_PRICES[tier] === 0 ? 'Comes with the ballpark' : formatMoney(TIER_PRICES[tier]),
                plots.length === 0 ? 'None' : String(plots.length),
                `${feet(shape.bases)} ft`,
                `${feet(shapeReach(shape, 0))} ft`,
                `${feet(shapeReach(shape, FOUL_ANGLE))} ft`,
              ];
            }),
          ),
          text('The mound, the fielders and every practice move with the infield size. From the Major Leagues the stadium can be walked through, from the gates up to a concourse of food stands and the upper deck. The food stands are concession stands you run yourself (see Concession stands).'),
        ],
      },
      {
        title: 'Plots',
        blocks: [
          text(`The bigger tiers grow over the city blocks next to the ballpark, so their plots have to be bought first. Each plot has a sale sign at the edge of its block: walk up to it and press ${use} (once you own the ballpark). A plot's outline is gold while it is needed for the next tier and green once you own it, and plots show on the city map. In Sandbox, Buy all plots in the pause menu's Sandbox tab buys every plot left at once. When the tier is built, the buildings, trees and parked vehicles on its plots are cleared and the stadium grows into them.`),
          text(`In a random city a plot can hold stores and homes. You cannot buy a plot, or build the tier that grows into it, while you own a store or a home there: the sale sign and the Upgrade ballpark section name what to sell first. Selling pays back everything you spent on it. When the park grows in, the stores there go for good, with their stock, and leave the city map.`),
          table(
            ['Plot', 'Cost', 'Needed for'],
            PLOTS.map((plot) => [PLOT_NAMES[plot], formatMoney(PLOT_PRICES[plot]), TIER_NAMES[plotTier(plot)]]),
          ),
        ],
      },
      {
        title: 'Facilities',
        blocks: [
          text('Each facility is bought once and restyles itself to match every new tier.'),
          table(
            ['Facility', 'Cost', 'Needs', 'What you get'],
            FACILITIES.map((facility) => {
              const tier = FACILITY_MIN_TIER[facility];
              const other = FACILITY_NEEDS[facility];
              const needs = [tier === STADIUM_TIERS[0] ? '' : `${TIER_NAMES[tier]} or higher`, other ? FACILITY_NAMES[other] : ''].filter(Boolean);
              return [FACILITY_NAMES[facility], formatMoney(FACILITY_PRICES[facility]), needs.join(', ') || 'Nothing', FACILITY_TEXT[facility]];
            }),
          ),
          list(
            `The lights switch box turns the lights on and off: walk up and press ${use}.`,
            'Dugouts and the weight room can be walked into; each cage lane has a door at its home end.',
          ),
        ],
      },
      ...(firstHall
        ? [
            {
              title: 'Hall of Fame',
              blocks: [
                text(`From the ${TIER_NAMES[firstHall]} the stadium has a walk-in Hall of Fame facing the north road, with its door in the middle of the north side. Inside are legends' plaques, a trophy case, retired jerseys, a giant bat and ball, and a career board with your home runs, your longest home run and each of your stats. Stand by an exhibit to read its caption, and walk back out of the door to leave. It comes with the tier and costs nothing more.`),
              ],
            },
          ]
        : []),
    ],
    related: ['ballpark', 'team', 'seasons', 'concessions', 'stats', 'day-night'],
  };
}
