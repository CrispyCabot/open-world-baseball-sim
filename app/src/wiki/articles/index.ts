import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';
import { ballparkArticle } from './ballpark.js';
import { barbershopArticle } from './barbershop.js';
import { baserunningArticle } from './baserunning.js';
import { battingArticle } from './batting.js';
import { cityArticle } from './city.js';
import { concessionsArticle } from './concessions.js';
import { controlsArticle } from './controls.js';
import { crashesArticle } from './crashes.js';
import { crimeArticle } from './crime.js';
import { dayNightArticle } from './dayNight.js';
import { dealershipArticle } from './dealership.js';
import { drivingArticle } from './driving.js';
import { fieldingArticle } from './fielding.js';
import { gameModesArticle } from './gameModes.js';
import { homesArticle } from './homes.js';
import { managementArticle } from './management.js';
import { mapArticle } from './map.js';
import { mechanicArticle } from './mechanic.js';
import { moneyArticle } from './money.js';
import { onFootArticle } from './onFoot.js';
import { owningStoresArticle } from './owningStores.js';
import { pitchingArticle } from './pitching.js';
import { pizzaArticle } from './pizza.js';
import { racesArticle } from './races.js';
import { practiceGameArticle } from './practiceGame.js';
import { savingArticle } from './saving.js';
import { scoutsArticle } from './scouts.js';
import { seasonsArticle } from './seasons.js';
import { soundArticle } from './sound.js';
import { statsArticle } from './stats.js';
import { storesArticle } from './stores.js';
import { teamArticle } from './team.js';

/** Every article in the order the topic list shows them; a new mechanic gets an article here. */
const ARTICLES: ((context: WikiContext) => WikiArticle)[] = [
  controlsArticle,
  gameModesArticle,
  moneyArticle,
  savingArticle,
  soundArticle,
  cityArticle,
  mapArticle,
  homesArticle,
  drivingArticle,
  crashesArticle,
  racesArticle,
  crimeArticle,
  dayNightArticle,
  storesArticle,
  owningStoresArticle,
  dealershipArticle,
  mechanicArticle,
  pizzaArticle,
  barbershopArticle,
  ballparkArticle,
  managementArticle,
  teamArticle,
  seasonsArticle,
  scoutsArticle,
  concessionsArticle,
  battingArticle,
  fieldingArticle,
  pitchingArticle,
  practiceGameArticle,
  baserunningArticle,
  onFootArticle,
  statsArticle,
];

export function wikiArticles(context: WikiContext): WikiArticle[] {
  return ARTICLES.map((build) => build(context));
}
