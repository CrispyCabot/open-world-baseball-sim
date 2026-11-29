import { City } from './City.js';
import { cityDesign, newCitySeed, withoutOwned } from './citySeed.js';
import type { GameOptions } from './GameOptions.js';

/** Builds the city before Game's own fields, which are made from it, from the saved game's seed or a new one. */
export abstract class CityHost {
  protected readonly city: City;

  constructor(options: GameOptions) {
    const saved = options.snapshot;
    const design = cityDesign(saved ? (saved.citySeed ?? null) : newCitySeed());
    this.city = new City(saved ? withoutOwned(design, [...saved.homes.owned, ...saved.stores.owned].map((owned) => owned.id)) : design);
  }
}
