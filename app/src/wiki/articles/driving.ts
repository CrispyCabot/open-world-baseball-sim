import { SPECIAL_CAR_PRICES, STARTER_CAR, formatMoney, gameModeRules } from '@owbs/shared';
import { vehicleSpec } from '../../game/vehicles/kinds.js';
import { list, table, text } from '../blocks.js';
import { duration, keyFor, mph } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function drivingArticle({ controls, touch, mode }: WikiContext): WikiArticle {
  const key = (action: Parameters<typeof keyFor>[1]) => keyFor(controls, action);
  const superCar = vehicleSpec('superCar');
  const sedan = vehicleSpec('sedan');
  const boost = superCar.tuning?.boost;
  const rules = gameModeRules(mode);
  return {
    id: 'driving',
    title: 'Driving',
    group: 'City',
    summary: 'Getting in, driving, drifting, boosting and the super car.',
    keywords: ['car', 'vehicle', 'drive', 'starter', 'own car', STARTER_CAR.name.toLowerCase(), 'drift', 'handbrake', 'boost', 'nitro', 'super car', 'truck', 'bus', 'semi', 'headlights', 'lights', 'night driving'],
    sections: [
      {
        title: 'Getting in and out',
        blocks: [
          text(`Walk up to a vehicle's cab and press ${touch ? 'Use' : key('use')} to drive it. Press it again to get out: on the driver's side when you are nearly stopped, or wherever there is room (the other side, behind, in front or on the roof). While a vehicle is on fire you can bail out at any speed and leave it rolling. The prompt says whether the vehicle is yours or whether taking it is a theft.`),
          text(`Every game starts with a car of your own, the ${STARTER_CAR.name}: a faded, rusty hatchback with a primer-grey bonnet and a roof rack, parked across the road from where you start. It is slow but it is yours, so driving it is never a crime. Any other car you park in your own garage becomes yours too.`),
        ],
      },
      {
        title: 'Controls',
        blocks: [
          touch
            ? list('The stick steers and drives: up for throttle, down to brake and then reverse.', 'Hold Brake to stop hard.', 'Lights switches the headlights on or off.', 'In a car with a boost, hold Boost.')
            : list(
                `${key('forward')} is the throttle and ${key('back')} brakes, then reverses once stopped.`,
                `${key('left')} and ${key('right')} steer; steering eases off as speed builds.`,
                `${key('handbrake')} is the handbrake.`,
                `${key('headlights')} switches the headlights on or off.`,
                `${key('sprint')} boosts in a car that has a boost.`,
              ),
          text('The camera pulls back for longer vehicles and swings behind you when you leave the mouse still. The top bar shows the vehicle\'s health, and a boost meter in a car that has one.'),
        ],
      },
      {
        title: 'Headlights',
        blocks: [
          text(`Every vehicle you drive has headlights. They come on by themselves when you get in after dark and stay off by day, and they follow dusk and dawn while you drive. ${touch ? 'The Lights button' : `${key('headlights')} (Lights on touch)`} switches them on or off; once you have switched them, they stay the way you left them until you get out, and the next drive starts automatic again.`),
          text('At night they light the road and whatever is ahead, with a soft beam and a glow round each lamp. By day they only brighten the lamps. Other cars keep their own lights, which come on at dusk.'),
        ],
      },
      {
        title: 'Drifting',
        blocks: [
          text('Pull the handbrake at speed and the rear lets go: the body keeps its momentum while it turns, so it slides sideways and leaves skid marks. Hold the throttle and steering through it for a longer power slide; traction comes back once you let go. Long vehicles slide less.'),
        ],
      },
      {
        title: 'The super car',
        blocks: [
          text(`A lime mid-engined wedge with a rear wing, the fastest thing in the city. It handles far better than anything else and only slides on the handbrake.`),
          table(
            ['', 'Super car', 'Sedan'],
            [
              ['Top speed', mph(superCar.maxSpeed), mph(sedan.maxSpeed)],
              ['Boosted top speed', boost ? mph(boost.maxSpeed) : 'None', 'None'],
              ['Acceleration (m/s^2)', superCar.acceleration, sedan.acceleration],
              ['Weight', `${superCar.mass} kg`, `${sedan.mass} kg`],
            ],
          ),
          boost
            ? text(`Boost: hold ${touch ? 'Boost' : key('sprint')}. A full meter lasts ${duration(boost.seconds)} and an empty one refills in ${duration(boost.recharge)}; an emptied meter has to refill a little before it fires again. Boosting lights the glow strips, blows flames from the exhausts and widens the view.`)
            : text('Boost: hold the sprint key in a car that has a boost.'),
          text(
            rules.specialCarsUnlocked
              ? `In this ${rules.name} game the super car is yours from the start: one is parked by the ballpark entrance, across the road from where you start, and the car dealership hands it over again, repaired, for free.`
              : `In this ${rules.name} game it has to be bought first, for ${formatMoney(SPECIAL_CAR_PRICES.superCar)}, at the car dealership's main display. Until then you cannot get in.`,
          ),
        ],
      },
    ],
    related: ['crashes', 'dealership', 'mechanic', 'map'],
  };
}
