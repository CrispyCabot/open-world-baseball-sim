import type { SwingSnapshotPanelProps } from './SwingSnapshotPanelProps.js';

const pct = (value: number) => `${Math.max(0, Math.min(1, value)) * 100}%`;
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const points = (outline: [number, number][]) => outline.map(([x, y]) => `${x},${-y}`).join(' ');

function timingCall(timing: number, window: number, perfect: number): string {
  if (Math.abs(timing) <= perfect) return 'Perfect';
  const side = timing < 0 ? 'early' : 'late';
  return Math.abs(timing) <= window ? side.charAt(0).toUpperCase() + side.slice(1) : `Too ${side}`;
}

function timingOff(timing: number): string {
  const ms = Math.round(Math.abs(timing) * 1000);
  return ms === 0 ? 'Dead on' : `${ms} ms ${timing < 0 ? 'early' : 'late'}`;
}

/** The last swing frozen at its contact frame: where the ball and the bat met the plane, the power and the timing. */
export function SwingSnapshotPanel({ snapshot, underMap }: SwingSnapshotPanelProps) {
  const { frame, zone, ballRadius, sweetSpot, power, timing, window, perfect, contact } = snapshot;
  const width = frame.right - frame.left;
  const height = frame.top - frame.bottom;
  const ballX = clamp(snapshot.ball[0], frame.left + ballRadius, frame.right - ballRadius);
  const ballY = clamp(snapshot.ball[1], frame.bottom + ballRadius, frame.top - ballRadius);
  const range = 2 * window;
  const call = timingCall(timing, window, perfect);
  const tone = call === 'Perfect' ? 'perfect' : Math.abs(timing) <= window ? 'ok' : 'off';
  return (
    <div key={snapshot.id} className={`swing${underMap ? ' swing--under-map' : ''}`} aria-label="Last swing">
      <div className="swing__head">
        <strong>Last swing</strong>
        <span className={`swing__result swing__result--${contact ? 'hit' : 'miss'}`}>{contact ? 'Contact' : 'Miss'}</span>
      </div>
      <svg className="swing__zone" viewBox={`${frame.left} ${-frame.top} ${width} ${height}`} style={{ aspectRatio: `${width} / ${height}` }} aria-hidden="true">
        {zone && (
          <rect
            className="swing__plate"
            x={zone.left}
            y={-zone.top}
            width={zone.right - zone.left}
            height={zone.top - zone.bottom}
            vectorEffect="non-scaling-stroke"
          />
        )}
        {snapshot.handle.length > 0 && <polygon className="swing__handle" points={points(snapshot.handle)} />}
        <polygon className="swing__barrel" points={points(snapshot.barrel)} vectorEffect="non-scaling-stroke" />
        <line
          className="swing__sweet"
          x1={sweetSpot[0]}
          x2={sweetSpot[0]}
          y1={-sweetSpot[1] - ballRadius}
          y2={-sweetSpot[1] + ballRadius}
          vectorEffect="non-scaling-stroke"
        />
        <circle className="swing__ball" cx={ballX} cy={-ballY} r={ballRadius} vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="swing__readouts">
        {power !== null && (
          <>
            <div className="swing__row">
              <span>Power</span>
              <strong>{Math.round(power * 100)}%</strong>
            </div>
            <div className="swing__bar">
              <span
                className="swing__fill"
                style={{ width: pct(power), background: `color-mix(in srgb, var(--cw-gold) ${Math.round(power * 100)}%, var(--cw-accent))` }}
              />
            </div>
          </>
        )}
        <div className="swing__row">
          <span>Timing</span>
          <strong className={`swing__call swing__call--${tone}`}>{call}</strong>
        </div>
        <div className="swing__gauge">
          <span className="swing__window" style={{ left: pct((range - window) / (2 * range)), width: pct(window / range) }} />
          <span className="swing__perfect" style={{ left: pct((range - perfect) / (2 * range)), width: pct(perfect / range) }} />
          <span className="swing__needle" style={{ left: pct((timing + range) / (2 * range)) }} />
        </div>
        <div className="swing__ends">
          <span>Early</span>
          <span>{timingOff(timing)}</span>
          <span>Late</span>
        </div>
      </div>
    </div>
  );
}
