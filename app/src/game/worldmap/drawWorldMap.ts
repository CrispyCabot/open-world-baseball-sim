import type { CityLayout } from '../CityLayout.js';
import { MAP_COLOURS, paintCity } from '../Minimap.js';
import type { GroundPoint } from '../navigation/GroundPoint.js';
import { drawPin, traceRoute } from './marks.js';
import type { MapView } from './MapView.js';
import { POI_KINDS, type PoiKind } from './poiKinds.js';
import type { PointOfInterest } from './PointOfInterest.js';
import type { WorldMapState } from './WorldMapState.js';

const ICON_RADIUS = 13;
const PIN_SIZE = 9;
const ARROW = 11;
const icons = new Map<PoiKind, Path2D>();

function icon(kind: PoiKind): Path2D {
  let path = icons.get(kind);
  if (!path) {
    path = new Path2D(POI_KINDS[kind].icon);
    icons.set(kind, path);
  }
  return path;
}

export function toScreen(view: MapView, x: number, z: number): GroundPoint {
  return { x: view.width / 2 + (x - view.x) * view.scale, z: view.height / 2 + (z - view.z) * view.scale };
}

export function toWorld(view: MapView, sx: number, sy: number): GroundPoint {
  return { x: view.x + (sx - view.width / 2) / view.scale, z: view.z + (sy - view.height / 2) / view.scale };
}

/** The points whose icons show at this zoom and are not filtered out. */
export function shownPoints(view: MapView, state: WorldMapState, hidden: ReadonlySet<PoiKind>): PointOfInterest[] {
  return state.points.filter((point) => !hidden.has(point.kind) && view.scale >= POI_KINDS[point.kind].iconScale);
}

/** The shown point whose icon is under (sx, sy) in CSS pixels, if any. */
export function pointAt(view: MapView, state: WorldMapState, hidden: ReadonlySet<PoiKind>, sx: number, sy: number): PointOfInterest | null {
  let best: PointOfInterest | null = null;
  let bestGap = ICON_RADIUS + 6;
  for (const point of shownPoints(view, state, hidden)) {
    const at = toScreen(view, point.x, point.z);
    const gap = Math.hypot(at.x - sx, at.z - sy);
    if (gap < bestGap) {
      bestGap = gap;
      best = point;
    }
  }
  return best;
}

/** Whether (sx, sy) in CSS pixels is on the destination's pin. */
export function onPin(view: MapView, state: WorldMapState, sx: number, sy: number): boolean {
  const goal = state.destination;
  if (!goal) return false;
  const at = toScreen(view, goal.x, goal.z);
  return Math.hypot(at.x - sx, at.z - 1.7 * PIN_SIZE - sy) < PIN_SIZE * 2.2;
}

function label(ctx: CanvasRenderingContext2D, text: string, detail: string | undefined, x: number, y: number) {
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgb(21 22 20 / 0.85)';
  ctx.fillStyle = '#ecebe6';
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
  if (!detail) return;
  ctx.font = '500 11px system-ui, sans-serif';
  ctx.fillStyle = '#c9c5ba';
  ctx.strokeText(detail, x, y + 14);
  ctx.fillText(detail, x, y + 14);
}

/** Draws the whole map as vectors for this view, so it stays sharp at any zoom; ratio is the device pixel ratio. */
export function drawWorldMap(ctx: CanvasRenderingContext2D, view: MapView, ratio: number, layout: CityLayout, state: WorldMapState, hidden: ReadonlySet<PoiKind>) {
  const { width, height, scale } = view;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = MAP_COLOURS.outside;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-view.x, -view.z);
  paintCity(ctx, layout.buildings, layout.lots);
  if (state.route) traceRoute(ctx, state.route, 6 / scale);
  if (state.vehicle) {
    ctx.fillStyle = '#f2c14e';
    ctx.strokeStyle = '#151614';
    ctx.lineWidth = 1.5 / scale;
    for (const rect of state.vehicle) {
      ctx.save();
      ctx.translate(rect.x, rect.z);
      ctx.rotate(-rect.heading);
      ctx.fillRect(-rect.hx, -rect.hz, rect.hx * 2, rect.hz * 2);
      ctx.strokeRect(-rect.hx, -rect.hz, rect.hx * 2, rect.hz * 2);
      ctx.restore();
    }
  }
  ctx.restore();

  const shown = shownPoints(view, state, hidden);
  for (const point of shown) {
    const style = POI_KINDS[point.kind];
    const at = toScreen(view, point.x, point.z);
    if (at.x < -40 || at.x > width + 40 || at.z < -40 || at.z > height + 40) continue;
    ctx.fillStyle = style.colour;
    ctx.strokeStyle = '#151614';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(at.x, at.z, ICON_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.translate(at.x - 8, at.z - 8);
    ctx.scale(16 / 24, 16 / 24);
    ctx.fillStyle = '#ffffff';
    ctx.fill(icon(point.kind), 'evenodd');
    ctx.restore();
    if (point.owned) {
      ctx.fillStyle = '#2f9e6a';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(at.x + ICON_RADIUS * 0.75, at.z - ICON_RADIUS * 0.75, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  for (const point of shown) {
    if (scale < POI_KINDS[point.kind].labelScale) continue;
    const at = toScreen(view, point.x, point.z);
    label(ctx, point.label, scale >= POI_KINDS[point.kind].labelScale * 1.6 ? point.detail : undefined, at.x, at.z + ICON_RADIUS + 3);
  }

  const goal = state.destination;
  if (goal) {
    const at = toScreen(view, goal.x, goal.z);
    ctx.save();
    ctx.translate(at.x, at.z);
    drawPin(ctx, PIN_SIZE);
    ctx.restore();
  }

  const player = toScreen(view, state.player.x, state.player.z);
  ctx.save();
  ctx.translate(player.x, player.z);
  ctx.rotate(-state.player.heading);
  ctx.fillStyle = '#f2c14e';
  ctx.strokeStyle = '#151614';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, ARROW);
  ctx.lineTo(ARROW * 0.7, -ARROW * 0.7);
  ctx.lineTo(0, -ARROW * 0.3);
  ctx.lineTo(-ARROW * 0.7, -ARROW * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
