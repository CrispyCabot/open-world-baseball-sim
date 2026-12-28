import type { RouteProgress } from '../navigation/RouteProgress.js';
import { POI_KINDS, type PoiKind } from './poiKinds.js';

export const ROUTE_COLOUR = '#b77bff';
const ROUTE_CASING = '#2a1747';

/** Strokes the route still ahead in whatever units ctx is in: solid along the road, dashed on and off it. */
export function traceRoute(ctx: CanvasRenderingContext2D, route: RouteProgress, width: number) {
  const { ahead, roadFrom, roadTo } = route;
  if (ahead.length < 2) return;
  const piece = (from: number, to: number) => {
    ctx.beginPath();
    for (let n = from; n <= to; n++) {
      const point = ahead[n];
      if (point) ctx.lineTo(point.x, point.z);
    }
    ctx.stroke();
  };
  const last = ahead.length - 1;
  const legs: [number, number, boolean][] = roadTo > roadFrom ? [[0, roadFrom, false], [roadFrom, roadTo, true], [roadTo, last, false]] : [[0, last, false]];
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [from, to, road] of legs) {
    if (to <= from) continue;
    ctx.setLineDash(road ? [] : [width * 1.2, width * 1.1]);
    if (road) {
      ctx.strokeStyle = ROUTE_CASING;
      ctx.lineWidth = width * 1.6;
      piece(from, to);
    }
    ctx.strokeStyle = ROUTE_COLOUR;
    ctx.lineWidth = road ? width : width * 0.7;
    piece(from, to);
  }
  ctx.restore();
}

/** A map pin in pixels with its point at the origin. */
export function drawPin(ctx: CanvasRenderingContext2D, size: number) {
  ctx.save();
  ctx.fillStyle = ROUTE_COLOUR;
  ctx.strokeStyle = '#151614';
  ctx.lineWidth = Math.max(1.5, size * 0.16);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-size * 0.25, -size * 0.7, -size, -size * 1.1, -size, -size * 1.7);
  ctx.arc(0, -size * 1.7, size, Math.PI, 0);
  ctx.bezierCurveTo(size, -size * 1.1, size * 0.25, -size * 0.7, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -size * 1.7, size * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const icons = new Map<PoiKind, Path2D>();

function iconPath(kind: PoiKind): Path2D {
  let path = icons.get(kind);
  if (!path) {
    path = new Path2D(POI_KINDS[kind].icon);
    icons.set(kind, path);
  }
  return path;
}

/** A kind's icon in pixels: its coloured disc of this radius, centred on the origin, with the white glyph inside. */
export function drawPoiIcon(ctx: CanvasRenderingContext2D, kind: PoiKind, radius: number) {
  ctx.save();
  ctx.fillStyle = POI_KINDS[kind].colour;
  ctx.strokeStyle = '#151614';
  ctx.lineWidth = Math.max(1.5, radius * 0.15);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const glyph = radius * 1.23;
  ctx.translate(-glyph / 2, -glyph / 2);
  ctx.scale(glyph / 24, glyph / 24);
  ctx.fillStyle = '#ffffff';
  ctx.fill(iconPath(kind), 'evenodd');
  ctx.restore();
}
