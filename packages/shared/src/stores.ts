import type { CarStats } from './CarStats.js';
import type { StoreItem } from './StoreItem.js';

export const STORE_KINDS = ['glove', 'bat', 'grocery', 'jewelry', 'car', 'pizza', 'mechanic', 'barber', 'gym', 'cages'] as const;
export type StoreKind = (typeof STORE_KINDS)[number];

/** The kinds that fill ordinary store fronts; the dealership, Misters Pizza, the mechanic, the gym and the batting cages are placed on their own. */
export const SHOP_KINDS = ['glove', 'bat', 'grocery', 'jewelry', 'barber'] as const satisfies readonly StoreKind[];

/** Kinds that cannot be bought: they only sell a service. */
export const UNOWNABLE_KINDS: readonly StoreKind[] = ['barber', 'gym', 'cages'];

export function ownable(kind: StoreKind): boolean {
  return !UNOWNABLE_KINDS.includes(kind);
}

export const STORE_KIND_NAMES: Record<StoreKind, string> = {
  glove: 'Glove store',
  bat: 'Bat store',
  grocery: 'Grocery store',
  jewelry: 'Jewelry store',
  car: 'Car dealership',
  pizza: 'Misters Pizza',
  mechanic: 'Mechanic',
  barber: 'Barbershop',
  gym: 'Gym',
  cages: 'Batting cages',
};

export const STORE_TIER_COUNT = 4;

export const STORE_TIER_NAMES: Record<StoreKind, readonly [string, string, string, string]> = {
  glove: ['Glove stall', 'Leather shop', 'Pro shop', 'Gold Glove gallery'],
  bat: ['Bat rack', 'Lumber shop', 'Bat works', 'Hall of Fame lumber'],
  grocery: ['Corner market', 'Neighbourhood grocer', 'Supermarket', 'Gourmet market'],
  jewelry: ['Trinket counter', 'Jeweller', 'Fine jewellery house', 'Diamond salon'],
  car: ['Used lot', 'Dealership', 'Luxury showroom', 'Supercar gallery'],
  pizza: ['Slice counter', 'Pizzeria', 'Wood-fired kitchen', 'Mister’s Flagship'],
  mechanic: ['Back-alley garage', 'Repair shop', 'Service centre', 'Race workshop'],
  barber: ['Barbershop', 'Barbershop', 'Barbershop', 'Barbershop'],
  gym: ['Gym', 'Gym', 'Gym', 'Gym'],
  cages: ['Batting cages', 'Batting cages', 'Batting cages', 'Batting cages'],
};

export const STORE_BRANDS: Record<StoreKind, readonly string[]> = {
  glove: ['Pocket & Lace', 'Webbing Works', 'The Mitt Shop', 'Soft Hands', 'Leatherhead Gloves'],
  bat: ['Lumber Yard', 'Sweet Spot Bats', 'Knob & Barrel', 'Ash Street Bats', 'Long Ball Lumber'],
  grocery: ['Fresh Basket', 'Corner Pantry', 'Green Grocer', 'Daily Market', 'Harvest Foods'],
  jewelry: ['Gold Standard', 'Diamond Row', 'The Gem Case', 'Sterling & Co', 'Championship Jewels'],
  car: ['Downtown Motors'],
  pizza: ['Misters Pizza'],
  mechanic: ['Grease Monkey Garage', 'Pit Stop Repairs', 'Wrench & Ratchet', 'Fender Bender Fixes'],
  barber: ['Fade Street Barbers', 'The Clean Cut', 'Bullpen Barbers', 'Sharp Corner', 'Clippers & Co'],
  gym: ['Iron Diamond Gym', 'Clubhouse Fitness', 'Big League Barbell'],
  cages: ['Swing City Cages', 'Sweet Spot Batting Cages', 'Line Drive Cages'],
};

/** First names a hired store manager can have. */
export const MANAGER_NAMES = ['Alex', 'Jordan', 'Casey', 'Riley', 'Morgan', 'Taylor', 'Jamie', 'Avery', 'Quinn', 'Sam', 'Robin', 'Drew', 'Reese', 'Rowan'] as const;

export const CAR_MODELS = ['zipHatch', 'familyWagon', 'boxVan', 'rallyCoupe', 'muscle', 'roadster', 'stretchLimo', 'monsterPickup', 'rocketGt'] as const;
export type CarModel = (typeof CAR_MODELS)[number];

export const CAR_STATS: Record<CarModel, CarStats> = {
  zipHatch: { name: 'Zip hatchback', price: 18_000, topSpeed: 29, acceleration: 10, steering: 0.7, mass: 1050, toughness: 0.9, boost: false, blurb: 'Tiny, nimble and cheap to run' },
  familyWagon: { name: 'Family wagon', price: 26_000, topSpeed: 30, acceleration: 8.5, steering: 0.6, mass: 1650, toughness: 1.2, boost: false, blurb: 'Long roof, room for the whole team' },
  boxVan: { name: 'Bread van', price: 31_000, topSpeed: 25, acceleration: 7, steering: 0.58, mass: 2400, toughness: 1.5, boost: false, blurb: 'A tall boxy van that shrugs off dents' },
  rallyCoupe: { name: 'Rally coupe', price: 48_000, topSpeed: 37, acceleration: 13, steering: 0.72, mass: 1250, toughness: 1.2, boost: false, blurb: 'Roof scoop, mud flaps, corners like it is on rails' },
  muscle: { name: 'Muscle car', price: 72_000, topSpeed: 42, acceleration: 15, steering: 0.56, mass: 1700, toughness: 1.3, boost: false, blurb: 'Long hood, big engine, straight-line monster' },
  roadster: { name: 'Roadster', price: 95_000, topSpeed: 43, acceleration: 15, steering: 0.74, mass: 1150, toughness: 1, boost: false, blurb: 'Open top two-seater with a light touch' },
  stretchLimo: { name: 'Stretch limo', price: 125_000, topSpeed: 31, acceleration: 7.5, steering: 0.52, mass: 3000, toughness: 1.6, boost: false, blurb: 'Nine metres of chrome and tinted glass' },
  monsterPickup: { name: 'Monster pickup', price: 145_000, topSpeed: 33, acceleration: 11, steering: 0.6, mass: 3200, toughness: 2.2, boost: false, blurb: 'Huge wheels and a lift kit; it barely notices a crash' },
  rocketGt: { name: 'Rocket GT', price: 340_000, topSpeed: 50, acceleration: 18, steering: 0.7, mass: 1350, toughness: 1.6, boost: true, blurb: 'Twin-fin hypercar with a boost, the fastest thing in town' },
};

function items(list: [string, string, number][]): StoreItem[] {
  return list.map(([id, name, price]) => ({ id, name, price }));
}

export const STORE_ITEMS: Record<StoreKind, readonly StoreItem[]> = {
  glove: items([
    ['teeBallGlove', 'Tee-ball glove', 40],
    ['outfieldGlove', 'Outfield glove', 140],
    ['infieldGlove', 'Infield glove', 160],
    ['firstBaseMitt', 'First base mitt', 180],
    ['catchersMitt', 'Catcher’s mitt', 220],
    ['proInfieldGlove', 'Pro infield glove', 320],
    ['goldGloveReplica', 'Gold Glove replica', 480],
    ['kipLeatherGlove', 'Custom kip leather glove', 650],
  ]),
  bat: items([
    ['teeBallBat', 'Tee-ball bat', 30],
    ['youthAluminumBat', 'Youth aluminium bat', 90],
    ['ashBat', 'Ash wood bat', 120],
    ['birchBat', 'Birch wood bat', 150],
    ['mapleBat', 'Maple wood bat', 160],
    ['proMapleBat', 'Pro maple bat', 240],
    ['compositeBat', 'Composite BBCOR bat', 350],
    ['hallOfFameBat', 'Hall of Fame replica bat', 520],
  ]),
  grocery: items([
    ['apples', 'Bag of apples', 3],
    ['bread', 'Loaf of bread', 4],
    ['milk', 'Milk', 4],
    ['eggs', 'Dozen eggs', 5],
    ['cereal', 'Cereal', 6],
    ['cheese', 'Cheese', 8],
    ['coffee', 'Coffee beans', 12],
    ['steak', 'Steak', 18],
  ]),
  jewelry: items([
    ['silverRing', 'Silver ring', 900],
    ['goldHoops', 'Gold hoops', 1_600],
    ['pearlNecklace', 'Pearl necklace', 2_800],
    ['goldChain', 'Gold chain', 4_500],
    ['diamondStuds', 'Diamond studs', 6_500],
    ['sapphirePendant', 'Sapphire pendant', 8_800],
    ['tennisBracelet', 'Diamond tennis bracelet', 14_000],
    ['championshipRing', 'Championship ring', 22_000],
  ]),
  car: CAR_MODELS.map((id) => ({ id, name: CAR_STATS[id].name, price: CAR_STATS[id].price })),
  pizza: items([
    ['cheesePizza', 'Cheese pizza', 11],
    ['pepperoniPizza', 'Pepperoni pizza', 13],
    ['margheritaPizza', 'Margherita pizza', 14],
    ['veggiePizza', 'Veggie pizza', 15],
    ['hawaiianPizza', 'Hawaiian pizza', 15],
    ['bbqChickenPizza', 'BBQ chicken pizza', 17],
    ['meatLoversPizza', 'Meat lovers pizza', 19],
    ['mistersSpecial', 'Mister’s Special', 22],
  ]),
  mechanic: items([
    ['motorOil', 'Motor oil', 25],
    ['sparkPlugs', 'Spark plugs', 18],
    ['brakePads', 'Brake pads', 90],
    ['battery', 'Car battery', 140],
    ['tyre', 'Tyre', 160],
    ['exhaust', 'Sports exhaust', 220],
    ['alloyRim', 'Alloy rim', 320],
    ['turboKit', 'Turbo kit', 1_400],
  ]),
  barber: [],
  gym: [],
  cages: [],
};
