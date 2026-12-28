import type { PoiStyle } from './PoiStyle.js';

/** Every kind of place the map can show; a new kind of place needs only an entry here and points that use it. */
export const POI_KINDS = {
  ballpark: { name: 'Ballpark', colour: '#3f9b5c', icon: 'M12 2.5L21.5 12L12 21.5L2.5 12Z M12 7L7 12L12 17L17 12Z', iconScale: 0, labelScale: 0 },
  board: { name: 'Ballpark board', colour: '#2f7fb8', icon: 'M6 3h12v18H6Z M8.5 7h7v2h-7Z M8.5 11h7v2h-7Z M8.5 15h5v2h-5Z', iconScale: 2, labelScale: 4 },
  weightRoom: { name: 'Weight room', colour: '#c0563f', icon: 'M2 10h3v4H2Z M5 6.5h3v11H5Z M16 6.5h3v11h-3Z M19 10h3v4h-3Z M8 11h8v2H8Z', iconScale: 1.8, labelScale: 3.5 },
  battingCages: { name: 'Batting cages', colour: '#c58a2b', icon: 'M3 4h18v16H3Z M5 6v12h14V6Z M9 6h1.5v12H9Z M13.5 6H15v12h-1.5Z M5 11.25h14v1.5H5Z', iconScale: 1.8, labelScale: 3.5 },
  bullpen: { name: 'Bullpen', colour: '#3a8f8f', icon: 'M2 17h20v2H2Z M8 13h8l2 4H6Z M11 5.5a1.5 1.5 0 1 1 0 .01Z M10.5 8h2v5h-2Z', iconScale: 1.8, labelScale: 3.5 },
  offices: { name: 'Executive offices', colour: '#5b6bb5', icon: 'M3 8h18v12H3Z M8.5 4h7v4h-2V6h-3v2h-2Z M3 12.5h18v1.5H3Z', iconScale: 1.8, labelScale: 3.5 },
  hallOfFame: { name: 'Hall of Fame', colour: '#b8892f', icon: 'M6 3h12v4a6 6 0 0 1-12 0Z M3 4h3v2H3Z M18 4h3v2h-3Z M11 12.5h2v4h-2Z M7 17h10v2H7Z M5 19.5h14v1.5H5Z', iconScale: 1.8, labelScale: 3.5 },
  concession: { name: 'Concession stand', colour: '#d9534f', icon: 'M6 7h12l-1.6 14H7.6Z M5 4h14v2H5Z M12.5 1h1.6l-1 3h-1.6Z', iconScale: 2.2, labelScale: 4.5 },
  plotForSale: { name: 'Plot for sale', colour: '#e07b39', icon: 'M4 3h16v10H4Z M11 13h2v8h-2Z M7 6.5h10v1.5H7Z M7 9h7v1.5H7Z', iconScale: 0.8, labelScale: 3 },
  plotOwned: { name: 'Plot you own', colour: '#2f9e6a', icon: 'M6 3h2v18H6Z M8 4h11l-3 4l3 4H8Z', iconScale: 0.8, labelScale: 3 },
  park: { name: 'Park', colour: '#4f8a3a', icon: 'M12 2l7.5 11.5h-5V21h-5v-7.5h-5Z', iconScale: 0, labelScale: 1.4 },
  plaza: { name: 'Plaza', colour: '#8a7f6b', icon: 'M4 4h16v16H4Z M8 8v8h8V8Z M10.5 10.5h3v3h-3Z', iconScale: 0, labelScale: 1.4 },
  gloveStore: { name: 'Glove store', colour: '#b5793f', icon: 'M6 21V10a2 2 0 0 1 3 0V5a2 2 0 0 1 3 0v4a2 2 0 0 1 3 0v2a2 2 0 0 1 3 0v6a4 4 0 0 1-4 4Z', iconScale: 1.2, labelScale: 3.5 },
  batStore: { name: 'Bat store', colour: '#2f6db3', icon: 'M3 19.5L4.5 21L7.5 18L6 16.5Z M6.5 15.5L16.5 5a2.5 2.5 0 0 1 3.5 3.5L9.5 18.5Z', iconScale: 1.2, labelScale: 3.5 },
  groceryStore: { name: 'Grocery store', colour: '#3d8a3d', icon: 'M3 9h18l-2 11H5Z M8 9l3-5h2l-3 5Z M14 4h2l3 5h-2Z', iconScale: 1.2, labelScale: 3.5 },
  jewelryStore: { name: 'Jewelry store', colour: '#7b4fa0', icon: 'M7 4h10l4 5l-9 12L3 9Z M7.5 9h9L12 16Z', iconScale: 1.2, labelScale: 3.5 },
  barbershop: { name: 'Barbershop', colour: '#c8102e', icon: 'M9 2h6v2H9Z M9 20h6v2H9Z M10 4h4v16h-4Z M10 8l4-2v2l-4 2Z M10 13l4-2v2l-4 2Z', iconScale: 1.2, labelScale: 3.5 },
  carDealership: { name: 'Car dealership', colour: '#c8423a', icon: 'M3 16v-4l2.5-5h13l2.5 5v4h-2a2 2 0 0 1-4 0H9a2 2 0 0 1-4 0Z M7 11h10l-1.5-3h-7Z', iconScale: 0.8, labelScale: 2.5 },
  mechanic: { name: 'Mechanic', colour: '#e1a93c', icon: 'M14.5 3a5 5 0 0 0-4.6 6.9L3 16.8L7.2 21l6.9-6.9A5 5 0 0 0 21 9.5l-3 3l-3.5-1l-1-3.5l3-3A5 5 0 0 0 14.5 3Z', iconScale: 0.8, labelScale: 2.5 },
  cityGym: { name: 'Gym', colour: '#c0563f', icon: 'M2 10h3v4H2Z M5 6.5h3v11H5Z M16 6.5h3v11h-3Z M19 10h3v4h-3Z M8 11h8v2H8Z', iconScale: 0.8, labelScale: 2.5 },
  cityCages: { name: 'Batting cages', colour: '#c58a2b', icon: 'M3 4h18v16H3Z M5 6v12h14V6Z M9 6h1.5v12H9Z M13.5 6H15v12h-1.5Z M5 11.25h14v1.5H5Z', iconScale: 0.8, labelScale: 2.5 },
  home: { name: 'Your home', colour: '#3a9ad9', icon: 'M12 3L2 11.5h3V21h5.5v-6h3v6H19v-9.5h3Z', iconScale: 0.8, labelScale: 2.5 },
  policeStation: { name: 'Police station', colour: '#3b6fe0', icon: 'M12 2l8 3v6c0 5-3.5 9-8 11c-4.5-2-8-6-8-11V5Z M12 7l1.4 2.9l3.1.4l-2.3 2.1l.6 3.1l-2.8-1.5l-2.8 1.5l.6-3.1l-2.3-2.1l3.1-.4Z', iconScale: 0.8, labelScale: 2.5 },
  sketchyShop: { name: 'Sketchy Shop', colour: '#8e5bc8', icon: 'M4 9l2-5h12l2 5Z M5 10h14v10H5Z M9.5 13a2.5 2.5 0 1 1 5 0c0 1.6-2.5 1.8-2.5 3.5 M11 18h2v1.5h-2Z', iconScale: 0.8, labelScale: 2.5 },
  getaway: { name: 'Getaway spot', colour: '#5fb83f', icon: 'M3 10L12 4l9 6v11H3Z M6 12h12v1.8H6Z M6 15h12v1.8H6Z M6 18h12v1.8H6Z', iconScale: 0, labelScale: 1.4 },
  mistersPizza: { name: 'Misters Pizza', colour: '#c8302a', icon: 'M12 21L3 5a14 14 0 0 1 18 0Z M8 8h2v2H8Z M13 10h2v2h-2Z M11 14h2v2h-2Z', iconScale: 0.8, labelScale: 2.5 },
  parkingGarage: { name: 'Parking garage', colour: '#3d7fc4', icon: 'M7 3h6.5a5 5 0 0 1 0 10H10.5v8H7Z M10.5 6.2v3.6h3a1.8 1.8 0 0 0 0-3.6Z', iconScale: 0.8, labelScale: 2.5 },
  race: { name: 'Street race', colour: '#d6362f', icon: 'M4 2h2v20H4Z M6 3h14v10H6Z M9.5 3H13v5H9.5Z M16.5 3H20v5h-3.5Z M6 8h3.5v5H6Z M13 8h3.5v5H13Z', iconScale: 0, labelScale: 2 },
  towTruck: { name: 'Tow truck', colour: '#e39a1c', icon: 'M2 13h11V8h4.6l3.4 4.2V16H2Z M14.4 9.6h2.5l2 2.6h-4.5Z M5 16.1a1.9 1.9 0 1 1-.01 0Z M17 16.1a1.9 1.9 0 1 1-.01 0Z M3.6 12.5L8.4 5h1.8L5.4 12.5Z', iconScale: 0, labelScale: 3 },
} as const satisfies Record<string, PoiStyle>;

export type PoiKind = keyof typeof POI_KINDS;
export const POI_KIND_LIST = Object.keys(POI_KINDS) as PoiKind[];
