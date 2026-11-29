import { City } from './City.js';
import { cityDesign, newCitySeed } from './citySeed.js';
import type { GameOptions } from './GameOptions.js';

/** Builds the city before Game's own fields, which are made from it, from the saved game's seed or a new one. */
export abstract class CityHost {
  protected readonly city: City;

  constructor(options: GameOptions) {
    this.city = new City(cityDesign(options.snapshot ? (options.snapshot.citySeed ?? null) : newCitySeed()));
  }
}
