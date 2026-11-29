import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { CITY_HALF } from '../game/layout.js';
import { EDGE } from '../game/Minimap.js';
import { drawWorldMap, onPin, pointAt, toWorld } from '../game/worldmap/drawWorldMap.js';
import type { MapView } from '../game/worldmap/MapView.js';
import { POI_KINDS, POI_KIND_LIST, type PoiKind } from '../game/worldmap/poiKinds.js';
import type { WorldMapState } from '../game/worldmap/WorldMapState.js';
import { pressHandlers } from './pressHandlers.js';
import type { WorldMapScreenProps } from './WorldMapScreenProps.js';

const MAX_SCALE = 16;
const START_SPAN = 320;
const TAP_MOVE = 6;
const TAP_TIME = 450;
const WHEEL_ZOOM = 0.0016;
const BUTTON_ZOOM = 1.6;

function distanceText(metres: number): string {
  return metres < 1000 ? `${Math.max(10, Math.round(metres / 10) * 10)} m` : `${(metres / 1000).toFixed(1)} km`;
}

/** The whole city, full screen: drag or pinch to look around, wheel to zoom, tap to set a waypoint and get a route. */
export function WorldMapScreen({ game, touch, mapKey, onClose }: WorldMapScreenProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const layout = useMemo(() => game.mapLayout(), [game]);
  const [state, setState] = useState<WorldMapState>(() => game.mapState());
  const [hidden, setHidden] = useState<ReadonlySet<PoiKind>>(new Set());
  const [legend, setLegend] = useState(() => !touch && window.innerWidth > 720);
  const view = useRef<MapView>({ x: state.player.x, z: state.player.z, scale: 2, width: 0, height: 0 });
  const placed = useRef(false);
  const latest = useRef({ state, hidden });
  latest.current = { state, hidden };
  const frame = useRef(0);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ x: number; y: number; at: number; moved: boolean } | null>(null);

  const kinds = useMemo(() => POI_KIND_LIST.filter((kind) => state.points.some((point) => point.kind === kind)), [state.points]);

  const draw = () => {
    const element = canvas.current;
    const ctx = element?.getContext('2d');
    if (!element || !ctx || view.current.width === 0) return;
    drawWorldMap(ctx, view.current, element.width / view.current.width, layout, latest.current.state, latest.current.hidden);
  };

  const schedule = () => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      draw();
    });
  };

  const minScale = () => (Math.min(view.current.width, view.current.height) * 0.95) / (EDGE * 2);

  const settle = () => {
    const current = view.current;
    current.scale = Math.min(MAX_SCALE, Math.max(minScale(), current.scale));
    current.x = Math.min(EDGE, Math.max(-EDGE, current.x));
    current.z = Math.min(EDGE, Math.max(-EDGE, current.z));
    schedule();
  };

  /** Zooms by factor keeping the world point under (sx, sy) where it is. */
  const zoomAt = (factor: number, sx: number, sy: number) => {
    const current = view.current;
    const before = toWorld(current, sx, sy);
    current.scale = Math.min(MAX_SCALE, Math.max(minScale(), current.scale * factor));
    const after = toWorld(current, sx, sy);
    current.x += before.x - after.x;
    current.z += before.z - after.z;
    settle();
  };

  const recenter = () => {
    view.current.x = latest.current.state.player.x;
    view.current.z = latest.current.state.player.z;
    settle();
  };

  const refresh = () => setState(game.mapState());

  useEffect(schedule, [state, hidden]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = element.clientWidth;
      const height = element.clientHeight;
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      view.current.width = width;
      view.current.height = height;
      if (!placed.current && width > 0) {
        placed.current = true;
        view.current.scale = Math.min(width, height) / START_SPAN;
      }
      settle();
      draw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const lines = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
      zoomAt(Math.exp(-event.deltaY * lines * WHEEL_ZOOM), event.clientX - rect.left, event.clientY - rect.top);
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener('wheel', wheel);
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, []);

  const local = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const tap = (sx: number, sy: number) => {
    const current = latest.current;
    if (onPin(view.current, current.state, sx, sy)) {
      game.clearWaypoint();
      refresh();
      return;
    }
    const point = pointAt(view.current, current.state, current.hidden, sx, sy);
    if (point) game.setWaypoint(point.x, point.z, point.label);
    else {
      const spot = toWorld(view.current, sx, sy);
      const inside = CITY_HALF - 2;
      game.setWaypoint(Math.min(inside, Math.max(-inside, spot.x)), Math.min(inside, Math.max(-inside, spot.z)));
    }
    refresh();
  };

  const down = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = local(event);
    pointers.current.set(event.pointerId, at);
    if (pointers.current.size === 1) gesture.current = { x: at.x, y: at.y, at: performance.now(), moved: false };
    else if (gesture.current) gesture.current.moved = true;
  };

  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const at = local(event);
    const others = [...pointers.current.entries()].filter(([id]) => id !== event.pointerId);
    const other = others[0]?.[1];
    pointers.current.set(event.pointerId, at);
    const current = view.current;
    if (other && others.length === 1) {
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(at.x - other.x, at.y - other.y);
      const midX = (at.x + other.x) / 2;
      const midY = (at.y + other.y) / 2;
      current.x -= (at.x - previous.x) / 2 / current.scale;
      current.z -= (at.y - previous.y) / 2 / current.scale;
      if (before > 1) zoomAt(after / before, midX, midY);
      else settle();
      return;
    }
    const start = gesture.current;
    if (start && Math.hypot(at.x - start.x, at.y - start.y) > TAP_MOVE) start.moved = true;
    if (!start?.moved) return;
    current.x -= (at.x - previous.x) / current.scale;
    current.z -= (at.y - previous.y) / current.scale;
    settle();
  };

  const up = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!pointers.current.delete(event.pointerId)) return;
    const start = gesture.current;
    if (pointers.current.size > 0) return;
    gesture.current = null;
    if (event.type === 'pointerup' && start && !start.moved && performance.now() - start.at < TAP_TIME) {
      const at = local(event);
      tap(at.x, at.y);
    }
  };

  const toggle = (kind: PoiKind) => {
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });
  };

  const centre = () => ({ x: view.current.width / 2, y: view.current.height / 2 });
  const { destination } = state;

  return (
    <div className="worldmap" role="dialog" aria-label="City map">
      <canvas
        ref={canvas}
        className="worldmap__canvas"
        aria-label="Map of the city"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onContextMenu={(event) => event.preventDefault()}
      />
      <div className="worldmap__bar">
        <h2 className="worldmap__title">City map</h2>
        <span className="game__spacer" />
        <button type="button" className="game__chip" aria-label="Zoom in" {...pressHandlers(() => zoomAt(BUTTON_ZOOM, centre().x, centre().y))}>
          +
        </button>
        <button type="button" className="game__chip" aria-label="Zoom out" {...pressHandlers(() => zoomAt(1 / BUTTON_ZOOM, centre().x, centre().y))}>
          -
        </button>
        <button type="button" className="game__chip" {...pressHandlers(recenter)}>
          Recenter
        </button>
        <button type="button" className="game__chip" aria-pressed={legend} {...pressHandlers(() => setLegend((on) => !on))}>
          Legend
        </button>
        <button type="button" className="game__chip worldmap__close" {...pressHandlers(onClose)}>
          {touch ? 'Close' : `Close (${mapKey} or Esc)`}
        </button>
      </div>
      {legend && (
        <div className="worldmap__legend">
          {kinds.map((kind) => (
            <button
              type="button"
              key={kind}
              className={`worldmap__kind${hidden.has(kind) ? ' worldmap__kind--off' : ''}`}
              aria-pressed={!hidden.has(kind)}
              {...pressHandlers(() => toggle(kind))}
            >
              <span className="worldmap__swatch" style={{ background: POI_KINDS[kind].colour }} />
              {POI_KINDS[kind].name}
            </button>
          ))}
        </div>
      )}
      <div className="worldmap__info">
        {destination ? (
          <>
            <span>
              <strong>{destination.label}</strong> {state.route ? `${distanceText(state.remaining)} by road` : 'No road route'}
            </span>
            <button type="button" className="game__chip" {...pressHandlers(() => {
              game.clearWaypoint();
              refresh();
            })}>
              Clear waypoint
            </button>
          </>
        ) : (
          <span>{touch ? 'Tap the map or a place to set a waypoint. Drag to move, pinch to zoom.' : 'Click the map or a place to set a waypoint. Drag to move, scroll to zoom.'}</span>
        )}
      </div>
    </div>
  );
}
