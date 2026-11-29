import { MAX_MOMENTUM, MIN_MOMENTUM, momentumName } from '@owbs/shared';
import type { MomentumMeterProps } from './MomentumMeterProps.js';

/** The team's momentum as a bar from ice cold to on fire, with its name and value. */
export function MomentumMeter({ momentum }: MomentumMeterProps) {
  const tone = momentum >= 20 ? 'hot' : momentum <= -20 ? 'cold' : 'steady';
  return (
    <span className={`momentum momentum--${tone}`}>
      <span className="menu__stat-head">
        <strong>{momentumName(momentum)}</strong>
        <span className="menu__stat-value">
          {momentum > 0 ? '+' : ''}
          {momentum}
        </span>
      </span>
      <span className="menu__stat-bar" role="meter" aria-label="Team momentum" aria-valuemin={MIN_MOMENTUM} aria-valuemax={MAX_MOMENTUM} aria-valuenow={momentum}>
        <span style={{ width: `${((momentum - MIN_MOMENTUM) / (MAX_MOMENTUM - MIN_MOMENTUM)) * 100}%` }} />
      </span>
    </span>
  );
}
