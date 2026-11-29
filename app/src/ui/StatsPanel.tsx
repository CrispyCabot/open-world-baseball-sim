import { DEFAULT_PLAYER_STATS, DEFAULT_STAT, MAX_STAT, MIN_STAT, STATS, STAT_BLURBS, STAT_NAMES, type Stat } from '@owbs/shared';
import { statNote } from '../game/stats/notes.js';
import type { StatsPanelProps } from './StatsPanelProps.js';

/** The pause menu's Stats tab: every stat with what it does, set straight from a slider for testing. */
export function StatsPanel({ stats, onChange }: StatsPanelProps) {
  const reset = () => {
    for (const stat of STATS) onChange(stat, DEFAULT_PLAYER_STATS[stat]);
  };
  return (
    <div className="menu__controls">
      <p className="menu__hint">
        Train in the weight room and batting cages once the ballpark has them, or set a stat here to try it out. {MIN_STAT} to {MAX_STAT}, starting at{' '}
        {DEFAULT_STAT}.
      </p>
      {STATS.map((stat: Stat) => (
        <label className="menu__field menu__stat" key={stat}>
          <span className="menu__stat-head">
            <strong>{STAT_NAMES[stat]}</strong>
            <span className="menu__stat-value">{stats[stat].toFixed(1)}</span>
          </span>
          <input type="range" min={MIN_STAT} max={MAX_STAT} step={1} value={stats[stat]} onChange={(event) => onChange(stat, Number(event.target.value))} />
          <span className="menu__stat-note">{statNote(stat, stats[stat])}</span>
          <span className="menu__stat-blurb">{STAT_BLURBS[stat]}</span>
        </label>
      ))}
      <button type="button" className="menu__button" onClick={reset}>
        Reset to {DEFAULT_STAT}
      </button>
    </div>
  );
}
