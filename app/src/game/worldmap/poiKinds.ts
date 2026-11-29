import type { PoiStyle } from './PoiStyle.js';

/** Every kind of place the map can show; a new kind of place needs only an entry here and points that use it. */
export const POI_KINDS = {
  ballpark: { name: 'Ballpark', colour: '#3f9b5c', icon: 'M12 2.5L21.5 12L12 21.5L2.5 12Z M12 7L7 12L12 17L17 12Z', iconScale: 0, labelScale: 0 },
  board: { name: 'Ballpark board', colour: '#2f7fb8', icon: 'M6 3h12v18H6Z M8.5 7h7v2h-7Z M8.5 11h7v2h-7Z M8.5 15h5v2h-5Z', iconScale: 2, labelScale: 4 },
  weightRoom: { name: 'Weight room', colour: '#c0563f', icon: 'M2 10h3v4H2Z M5 6.5h3v11H5Z M16 6.5h3v11h-3Z M19 10h3v4h-3Z M8 11h8v2H8Z', iconScale: 1.8, labelScale: 3.5 },
  battingCages: { name: 'Batting cages', colour: '#c58a2b', icon: 'M3 4h18v16H3Z M5 6v12h14V6Z M9 6h1.5v12H9Z M13.5 6H15v12h-1.5Z M5 11.25h14v1.5H5Z', iconScale: 1.8, labelScale: 3.5 },
  bullpen: { name: 'Bullpen', colour: '#3a8f8f', icon: 'M2 17h20v2H2Z M8 13h8l2 4H6Z M11 5.5a1.5 1.5 0 1 1 0 .01Z M10.5 8h2v5h-2Z', iconScale: 1.8, labelScale: 3.5 },
  offices: { name: 'Executive offices', colour: '#5b6bb5', icon: 'M3 8h18v12H3Z M8.5 4h7v4h-2V6h-3v2h-2Z M3 12.5h18v1.5H3Z', iconScale: 1.8, labelScale: 3.5 },
  plotForSale: { name: 'Plot for sale', colour: '#e07b39', icon: 'M4 3h16v10H4Z M11 13h2v8h-2Z M7 6.5h10v1.5H7Z M7 9h7v1.5H7Z', iconScale: 0.8, labelScale: 3 },
  plotOwned: { name: 'Plot you own', colour: '#2f9e6a', icon: 'M6 3h2v18H6Z M8 4h11l-3 4l3 4H8Z', iconScale: 0.8, labelScale: 3 },
  park: { name: 'Park', colour: '#4f8a3a', icon: 'M12 2l7.5 11.5h-5V21h-5v-7.5h-5Z', iconScale: 0, labelScale: 1.4 },
  plaza: { name: 'Plaza', colour: '#8a7f6b', icon: 'M4 4h16v16H4Z M8 8v8h8V8Z M10.5 10.5h3v3h-3Z', iconScale: 0, labelScale: 1.4 },
} as const satisfies Record<string, PoiStyle>;

export type PoiKind = keyof typeof POI_KINDS;
export const POI_KIND_LIST = Object.keys(POI_KINDS) as PoiKind[];
