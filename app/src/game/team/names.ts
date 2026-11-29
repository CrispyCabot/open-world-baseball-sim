import type { StadiumTier } from '@owbs/shared';

export const FIRST_NAMES = [
  'Ace', 'Benny', 'Carlos', 'Dex', 'Eddie', 'Frankie', 'Gus', 'Hank', 'Iggy', 'Jojo', 'Kiko', 'Lou', 'Manny', 'Nico', 'Ozzie',
  'Pete', 'Quinn', 'Rico', 'Sammy', 'Tito', 'Ugo', 'Vinny', 'Walt', 'Xavi', 'Yogi', 'Zeke', 'Rosa', 'Mae', 'Dot', 'Lena',
  'Kit', 'Ruby', 'Tess', 'Ivy', 'June', 'Pia', 'Nell', 'Bea', 'Gigi', 'Ola',
];

export const LAST_NAMES = [
  'Abbott', 'Barrows', 'Castillo', 'Dunn', 'Esposito', 'Flores', 'Gallo', 'Hughes', 'Ibarra', 'Jansen', 'Kowalski', 'Lindqvist',
  'Moreno', 'Nakamura', 'Okafor', 'Petrov', 'Quint', 'Russo', 'Santos', 'Tanaka', 'Underwood', 'Varga', 'Whitlock', 'Yates',
  'Zito', 'Bell', 'Crane', 'Dalton', 'Finch', 'Grady', 'Holt', 'Keene', 'Marsh', 'Novak', 'Pryor', 'Reyes', 'Stone', 'Vance',
];

/** Three-letter scoreboard names come from the first letters of a team's nickname. */
export const PLAYER_TEAM_NAME = 'Bombers';
export const PLAYER_TEAM_SHORT = 'BOM';

/** Each tier's league has its own towns and nicknames, so the Space Leagues sound like the Space Leagues. */
export const LEAGUE_TOWNS: Record<StadiumTier, readonly string[]> = {
  sandlot: ['Elm Street', 'Backyard', 'Maple Lane', 'Cul-de-sac', 'Vacant Lot', 'Corner Store'],
  highSchool: ['Central High', 'Westside High', 'Northridge', 'Eastview', 'Lincoln Prep', 'Valley High'],
  college: ['State', 'Tech', 'Riverside U', 'Highland College', 'Coastal U', 'Pine Ridge'],
  minorLeagues: ['Harbor City', 'Mill Town', 'Bayport', 'Rock Falls', 'Iron Springs', 'Cedar Rapids'],
  majorLeagues: ['Metropolis', 'Capital City', 'Gotham', 'Lakeshore', 'Bay City', 'Empire City'],
  spaceLeagues: ['Mars', 'Titan', 'Europa', 'Luna', 'Ganymede', 'Andromeda'],
};

export const LEAGUE_NICKNAMES: Record<StadiumTier, readonly string[]> = {
  sandlot: ['Rascals', 'Scrappers', 'Dustdevils', 'Pups', 'Rookies', 'Kids'],
  highSchool: ['Eagles', 'Panthers', 'Knights', 'Mustangs', 'Hornets', 'Wolves'],
  college: ['Owls', 'Bulldogs', 'Wildcats', 'Hawks', 'Cougars', 'Bears'],
  minorLeagues: ['Mudcats', 'Riverdogs', 'Sea Dogs', 'Lugnuts', 'Ironpigs', 'Tides'],
  majorLeagues: ['Giants', 'Monarchs', 'Kings', 'Sentinels', 'Thunder', 'Admirals'],
  spaceLeagues: ['Meteors', 'Comets', 'Rockets', 'Nebulas', 'Quasars', 'Astronauts'],
};
