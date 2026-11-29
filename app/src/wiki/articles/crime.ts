import {
  BAIL_SHARES,
  CAR_STATS,
  ESCAPE_XP_PER_STAR,
  GETAWAY_CAR_SHARE,
  JEWELRY_ALARM,
  MAX_THIEVING_LEVEL,
  MIN_THIEVING_LEVEL,
  OFFICERS_BY_LEVEL,
  SHOT_HEAT,
  SKETCHY_SHOP,
  STOLEN_VEHICLE_VALUES,
  STORE_ITEMS,
  THIEVING_XP,
  WANTED_LEVELS,
  WANTED_THRESHOLDS,
  clearHeatPrice,
  fenceXp,
  formatMoney,
  loseAfterSeconds,
  policeResponseSeconds,
} from '@owbs/shared';
import { POLICE_CAR } from '../../game/crime/policeCar.js';
import { POLICE } from '../../game/crime/tuning.js';
import { vehicleSpec } from '../../game/vehicles/kinds.js';
import { list, table, text } from '../blocks.js';
import { duration, keyFor, mph, percent } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function crimeArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  const steal = touch ? 'Steal' : keyFor(controls, 'steal');
  const shoot = touch ? 'Shoot' : 'left click';
  const levels = Array.from({ length: WANTED_LEVELS }, (_, index) => index + 1);
  const cars = Object.entries(STOLEN_VEHICLE_VALUES).sort((a, b) => a[1] - b[1]);
  const cooledFromTop = POLICE.coolOff.reduce((sum, seconds) => sum + seconds, 0);
  const { roadblock, helicopter, alarm, search } = POLICE;
  const topCar = Math.max(...Object.values(CAR_STATS).map((car) => car.price));
  const skill = Array.from({ length: MAX_THIEVING_LEVEL - MIN_THIEVING_LEVEL + 1 }, (_, index) => MIN_THIEVING_LEVEL + index);
  const response = (level: number) => {
    const seconds = policeResponseSeconds(level);
    return seconds > 0 ? `After ${seconds} s` : 'At once';
  };
  const lose = `${duration(loseAfterSeconds(MIN_THIEVING_LEVEL))} at Thieving level ${MIN_THIEVING_LEVEL}, down to ${duration(loseAfterSeconds(MAX_THIEVING_LEVEL))} at level ${MAX_THIEVING_LEVEL}`;
  const shelf = [STORE_ITEMS.grocery[0], STORE_ITEMS.glove[0], STORE_ITEMS.jewelry.at(-1)].flatMap((item) => (item ? [[item.name, item.price] as const] : []));
  const street = (['sedan', 'semiTrailer'] as const).map((kind) => [vehicleSpec(kind).name.replace(/^./, (first) => first.toUpperCase()), STOLEN_VEHICLE_VALUES[kind]] as const);
  const fenced = [...shelf, ...street];
  return {
    id: 'crime',
    title: 'Crime and the police',
    group: 'City',
    summary: 'Shoplifting and stealing cars, the wanted level and how it cools off, the police, the fixer on your phone, the getaway spot, the Sketchy Shop and jail.',
    keywords: ['thieving', 'skill', 'xp', 'response', 'crime', 'steal', 'shoplift', 'theft', 'parked car', 'tow truck', 'police', 'cop', 'wanted', 'stars', 'heat', 'cool', 'cooling', 'arrest', 'jail', 'bail', 'tase', 'gun', 'shoot', 'sketchy', 'fence', 'fixer', 'phone', 'getaway', 'contact', 'search', 'hide', 'night', 'carjack', 'escape', 'roadblock', 'spikes', 'spike strip', 'helicopter', 'alarm', 'jewelry', 'patrol', 'chase', 'pursuit'],
    sections: [
      {
        title: 'Stealing',
        blocks: [
          list(
            `Shoplifting: in any store you do not own, walk up to an item on the wall and press ${steal} instead of buying it. It goes in your pockets at its shelf price. You can never steal from a store you own.`,
            `Showroom cars: at the dealership, press ${steal} beside a car on the floor. It waits at the exit bay like a bought one and you drive straight off in it.`,
            `Carjacking: stand in the way of a car in traffic and it stops for you; while it is stopped or crawling, step up to its cab and press ${use}. You take the wheel and drive off. A tow truck with an empty bed can be taken the same way.`,
            `Parked cars: every car parked at the curbs belongs to someone else, so driving one off is a theft and its value goes on the heat. Getting back into a car you already stole is not a new crime. Your own cars (the starter car, cars bought at the dealership, the super car once it is yours, and any car you have parked in your garage) are never stolen.`,
            `Garage cars: the cars on the levels of a parking garage are stolen the same way and earn the same heat. Police cars and officers follow you up the ramps, so a garage is no hiding place.`,
            `Jewelry stores are alarmed. Everything taken from one counts ${JEWELRY_ALARM.heatMultiplier} times its shelf price on your heat, and the first piece sets you to at least ${JEWELRY_ALARM.minimumLevel} stars. The bell rings for ${duration(alarm.rings)}, ${alarm.units} patrol cars nearby answer it the moment the police respond (see Thieving below), and it tells the police where you are for ${duration(alarm.tipSeconds)} after each piece, however well you hide, counted from when they respond.`,
          ),
          text(`Get out of a stolen car and it stays yours to get back into, wherever you left it, until it is sold, towed or claimed. A car stolen out of traffic or a showroom is not saved, and one you leave more than a few blocks behind is towed; loading a game while in one puts you on foot where it was. A stolen parked car stays where you leave it and is saved as stolen. A car stolen out of a parking garage is not saved: load the game again and it is back in its bay, unless you parked it in your own garage first. Either kind sells at the Sketchy Shop and the getaway spot. Park a stolen car in your own garage and it becomes yours and is no longer stolen, but the heat you already earned stays until it cools off.`),
          table(['Vehicle', 'Value'], [...cars.map(([kind, value]) => [vehicleSpec(kind as Parameters<typeof vehicleSpec>[0]).name, formatMoney(value)]), ['Showroom cars', 'Their sticker price']]),
        ],
      },
      {
        title: 'Heat and the wanted level',
        blocks: [
          text(`Every crime adds its value to your heat, and crimes stack: an apple and then a getaway car is the price of both. Every shot that hits an officer or a police car adds ${formatMoney(SHOT_HEAT)} more. Heat sets your wanted level, up to ${WANTED_LEVELS} stars, shown at the top of the screen; the level sets how many officers come for you.`),
          table(
            ['Stars', 'Heat from', 'Officers', 'Roadblocks', 'Bail', 'Cools off in', 'Fixer or contact'],
            levels.map((level) => [
              level,
              formatMoney(WANTED_THRESHOLDS[level - 1] ?? 0),
              OFFICERS_BY_LEVEL[level] ?? 0,
              level >= roadblock.stars ? (roadblock.byLevel[level] ?? 0) : 0,
              percent(BAIL_SHARES[level] ?? 0),
              duration(POLICE.coolOff[level - 1] ?? 0),
              formatMoney(clearHeatPrice(level)),
            ]),
          ),
          text(
            `Your stars never last for ever. Once the police have lost you (see below), the heat cools off: stay lost for the time in the table and the top star comes off, then the next, until none are left and the officers still out drive off. From ${WANTED_LEVELS} stars that is ${duration(cooledFromTop)} of lying low. While it cools, the stars dim, the top one fades in and out, and a countdown shows when it goes. Being seen again or a new crime starts the star that was cooling over, and stars already gone stay gone. As each star comes off, the officers the lower level does not need head back to the station.`,
          ),
        ],
      },
      {
        title: 'The police',
        blocks: [
          list(
            `There is one police station in the city, with a blue pin on the minimap and the city map. A crime that makes you wanted from no stars takes the police a while to answer, set by your Thieving level (see below): the stars show at once with Police on the way and a countdown, but nobody comes out, no patrol joins and no witness tip or sighting counts until it ends. A crime while they are already after you adds no new wait. When they respond, officers walk out of it one by one, ${duration(POLICE.dispatchGap)} apart, get into their cars and drive to you along the roads. From ${POLICE.patrolStars} stars only the first ${POLICE.fromStation} come from the station: the rest are patrols already on the road, turning up ${POLICE.patrolNear} to ${POLICE.patrolFar} m from you, out of sight, one every ${duration(POLICE.patrolGap)}. They only exist while you are wanted.`,
            `They work together. While they know where you are, the ${POLICE.chasers} nearest cars chase you, coming up on either side rather than piling into each other; the others read where you are heading along the roads and race for the crossings ahead of you, straight on and down the side roads, and wait there to ram you as you arrive.`,
            `Police cars top out at ${mph(POLICE_CAR.maxSpeed)} and are ${POLICE_CAR.toughness} times as tough as an ordinary car, so they ram you to wreck your car and get you out of it. They flash red and blue and show on the minimap.`,
            `Once you are on foot and close, an officer gets out and runs at you, and so does one who can see you but would have a long way round by road. Officers on foot fan out to close in from different sides. If one touches you, you are tased and arrested ${duration(POLICE.taseFreeze)} later.`,
            `From ${roadblock.stars} stars they put up roadblocks (see the table for how many at once, one every ${duration(roadblock.gap)} at most): two cruisers angled across the road ${roadblock.near} to ${roadblock.far} m ahead of you, out of your sight, with their officers standing behind and a spike strip across the whole road in front. A police radio crackles when one goes up. While they have lost you, they block the roads out of the search area instead. You can ram through, but a cruiser is heavy and tough, and the spikes do ${roadblock.spikeDamage} damage, make the car slide and leave it at ${percent(roadblock.flatSpeed)} of its top speed until a mechanic repairs it. Stop near one on foot and its officers come for you; get past it and they join the chase.`,
            `At ${helicopter.stars} stars a helicopter joins in. It flies over where the police think you are at up to ${mph(helicopter.speed)} and its spotlight, ${helicopter.beam} m across, sees you through anything but a roof: get indoors or outrun it.`,
            `Officers see up to ${POLICE.sight} m by day and ${POLICE.nightSight} m at night, but not through buildings or vehicles. For ${duration(POLICE.tipSeconds)} after each crime, or after the police respond if they had not yet, witnesses keep telling them where you are wherever you hide.`,
            `Once they do not know where you are, they search round the last place they did. The minimap shows that search area as a red circle, reaching ${search.start} m at first and ${search.growth} m further every second after, up to ${search.max} m. They do not stay put: the circle creeps toward where you really are, ${search.drift[0]} m a second at 1 star up to ${search.drift[search.drift.length - 1]} m a second at ${WANTED_LEVELS}, until it is ${search.closest} m from you, and each car sweeps a different crossing, leaning toward your side of it, with about ${percent(search.range)} ranging up to ${search.reach} times past its edge, so a far corner or the edge of the city is not safe for long. A third of the force (with more than two officers) waits at the crossings round its edge, the way you were heading first. Keep moving, put distance between you and them, and get indoors where you can.`,
            `Once no officer has seen you and no witness tip has run for long enough (${lose}, the same at every star count), they have lost you. The stars read Searching, with a countdown, while they look, and Cooling off, with a countdown to the next star coming off, once they have lost you.`,
          ),
        ],
      },
      {
        title: 'Thieving',
        blocks: [
          text(
            `Thieving is a skill from level ${MIN_THIEVING_LEVEL}, where everyone starts, to ${MAX_THIEVING_LEVEL}. The higher it is, the longer the police take to answer a crime that starts a chase and the sooner they lose you once you are out of sight. The pause menu's Stats tab shows your level and how far you are to the next; a toast says when it goes up.`,
          ),
          list(
            'Fencing: every stolen item sold at the Sketchy Shop, and every stolen car sold there or handed to the getaway contact, earns XP: the square root of its value, rounded, so big jobs pay more without dwarfing small ones.',
            `Losing the police: the first time they lose you in a chase earns ${ESCAPE_XP_PER_STAR} XP for each star you had. Lose them again later in the same chase with more stars than before and the extra stars earn it too.`,
            'Nothing is earned for loot taken off you in an arrest, or for a stolen car you keep.',
          ),
          table(['Stolen', 'Value', 'Fencing XP'], fenced.map(([name, value]) => [name, formatMoney(value), fenceXp(value)])),
          table(
            ['Level', 'XP from', 'Police respond', 'Lost after'],
            skill.map((level) => [level, (THIEVING_XP[level - 1] ?? 0).toLocaleString('en-US'), response(level), `${loseAfterSeconds(level)} s`]),
          ),
        ],
      },
      {
        title: 'Getting away: the phone',
        blocks: [
          text(`If you own a home, the quickest way to clear your stars is to get home undetected and call the fixer from the phone on the coffee table in your living room (press ${use} beside it). The fixer charges the fee in the table above for your stars, from ${formatMoney(clearHeatPrice(1))} at 1 star to ${formatMoney(clearHeatPrice(WANTED_LEVELS))} at ${WANTED_LEVELS}, and turns you down if you cannot pay. Undetected means all of these:`),
          list(
            `No officer has seen you and no witness tip has run for ${lose}.`,
            `The police did not see you go in. Go into a home while seen, or within ${duration(POLICE.seenGoingIn)} of being seen, and they watch it: you have to leave, lose them and come back.`,
          ),
          text('The stars are gone at once; the officers still out drive off.'),
        ],
      },
      {
        title: 'Getting away: the getaway spot',
        blocks: [
          text(
            `If you own no home, a contact can do the same. The moment the police lose you, a green getaway pin shows on the minimap and the city map, at whichever of a few fixed spots round the city is nearest you, all well away from the police station and the ballpark. A contact waits on the pavement there. Walk up and press ${use}, or pull up at the curb in front, stop and press ${use}, and pay the same fee as the fixer (see the table above) for your stars to be gone. Without the money the contact tells you how much it takes and waits.`,
          ),
          list(
            `Arrive in a stolen car and the contact takes it off your hands too, counting ${percent(GETAWAY_CAR_SHARE)} of its value toward the fee: you pay the rest, or get the difference if the car is worth more (the Sketchy Shop pays more, but does not clear your stars).`,
            `The fees are set so stealing one car and clearing its heat is no profit: even the dearest showroom car, at ${formatMoney(topCar)}, fetches ${formatMoney(Math.round(topCar * SKETCHY_SHOP.carShare))} at the Sketchy Shop, under the ${WANTED_LEVELS} star fee. A paid clean slate needs a bigger haul, or you can still lie low until the stars cool off for nothing.`,
            'The pin goes once you are seen again, and comes back, at the spot nearest you then, the next time they lose you. It also goes once your stars are gone, and never shows once you own a home: use the phone there instead.',
          ),
        ],
      },
      {
        title: 'Jail and bail',
        blocks: [
          text(`Arrested, you are taken to a cell at the station. Your heat and everything in your pockets are gone. To get out, pay bail: a share of the money in hand set by your stars when you were caught (see the table above), never counting store cash. You stay in the cell until you pay, even across a save.`),
        ],
      },
      {
        title: 'The Sketchy Shop',
        blocks: [
          list(
            `One small purple-pinned shop in the city buys stolen goods, no questions asked. Press ${use} at its door to sell items from your pockets for ${percent(SKETCHY_SHOP.itemShare)} of their shelf price, one at a time or all at once.`,
            `Drive a stolen car up to its door and stop to sell it for ${percent(SKETCHY_SHOP.carShare)} of its value.`,
            `It also sells a gun for ${formatMoney(SKETCHY_SHOP.gunPrice)}. It is yours for good and saved with your game.`,
          ),
          text('Selling at the shop does not clear your stars.'),
        ],
      },
      {
        title: 'The gun',
        blocks: [
          text(`While the police are out and you are on foot, a crosshair shows and ${shoot} fires the way the camera looks, up to ${POLICE.gunRange} m, one shot every ${duration(POLICE.gunCooldown)}. A hit on an officer knocks them down for ${duration(POLICE.knockedDown)}; ${POLICE.hitsToDisable} hits on a police car put it out of action and its officer has to chase you on foot. Every hit adds to your heat, so fighting back brings more police.`),
        ],
      },
    ],
    related: ['homes', 'money', 'city', 'driving', 'crashes', 'dealership', 'stats'],
  };
}
