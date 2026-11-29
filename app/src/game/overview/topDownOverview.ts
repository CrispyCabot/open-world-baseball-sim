import { City } from '../City.js';
import { cityDesign } from '../citySeed.js';
import { MAP_COLOURS, drawCity } from '../Minimap.js';

/** The classic city as a flat map on a canvas, for Home while no aerial capture is committed. Needs no WebGL. */
export function topDownOverview(width = 1920, height = 1080): HTMLCanvasElement {
  const city = new City(cityDesign(null));
  const map = drawCity(city.colliders, [], city.garages.outlines);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.fillStyle = MAP_COLOURS.outside;
  ctx.fillRect(0, 0, width, height);
  const size = Math.min(width, height) * 0.86;
  ctx.drawImage(map, (width - size) / 2, (height - size) / 2, size, size);
  return canvas;
}
