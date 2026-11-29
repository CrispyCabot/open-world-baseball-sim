import { STAT_NAMES } from '@owbs/shared';
import type { TrainingPanelProps } from './TrainingPanelProps.js';

const pct = (value: number) => `${Math.max(0, Math.min(1, value)) * 100}%`;

/** The overlay at a training station: the trained stat, the set's gauge or aim and how the last set went. */
export function TrainingPanel({ hud, touch, useKey }: TrainingPanelProps) {
  const { game, stat } = hud;
  if (!hud.station || !stat) return null;
  const press = touch ? 'tap Swing' : 'click';
  const target = game?.target ?? null;
  const meter = game?.meter ?? null;
  return (
    <div className="training">
      <div className="training__head">
        <strong>{hud.station}</strong>
        <span>
          {STAT_NAMES[stat]} {hud.value.toFixed(1)}
        </span>
      </div>
      {game ? (
        <>
          <p className="training__hint">{game.hint.replace(/^Click/, press.charAt(0).toUpperCase() + press.slice(1)).replace(' click ', ` ${press} `)}</p>
          <p className="training__level">{game.level}</p>
          <div className="training__row">
            <span>{game.progress}</span>
            <span className="training__feedback">{game.feedback}</span>
          </div>
          {meter && (
            <div className={`training__meter${meter.vertical ? ' training__meter--vertical' : ''}`}>
              <span
                className="training__band"
                style={meter.vertical ? { bottom: pct(meter.band[0]), height: pct(meter.band[1] - meter.band[0]) } : { left: pct(meter.band[0]), width: pct(meter.band[1] - meter.band[0]) }}
              />
              <span className="training__needle" style={meter.vertical ? { bottom: pct(meter.value) } : { left: pct(meter.value) }} />
            </div>
          )}
          {target && (
            <div className="training__zone">
              <span className="training__ring" style={circle(target.x, target.y, target.ring)} />
              <span className="training__ball" style={circle(target.x, target.y, target.radius)} />
              <span className="training__bat" style={circle(target.aimX, target.aimY, target.aimRadius)} />
            </div>
          )}
        </>
      ) : (
        <p className="training__hint">{hud.result}</p>
      )}
      <p className="training__foot">
        {game
          ? `${touch ? 'Use' : useKey} or move to stop`
          : hud.resting
            ? 'Catch your breath'
            : `${touch ? 'Tap Swing' : 'Click'} for another set, ${touch ? 'Use' : useKey} or move to leave`}
      </p>
    </div>
  );
}

/** A circle in the zone from a centre in -1..1 (up positive) and a radius as a fraction of the half width. */
function circle(x: number, y: number, radius: number) {
  return { left: pct((x + 1) / 2), top: pct((1 - y) / 2), width: pct(radius), height: pct(radius) };
}
