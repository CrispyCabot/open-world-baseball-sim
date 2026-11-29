import { DEFAULT_PLAYER_STATS, DEFAULT_STAT, MAX_STAT, MIN_STAT, STATS, STAT_BLURBS, STAT_NAMES, type Stat } from '@owbs/shared';
import { statNote } from '../game/stats/notes.js';
import type { StatsPanelProps } from './StatsPanelProps.js';

/** Every stat with what it does: read-only on the Stats tab, set from a slider in the Sandbox tab. */
export function StatsPanel({ stats, editable, hint, onChange }: StatsPanelProps) {
  const reset = () => {
    for (const stat of STATS) onChange(stat, DEFAULT_PLAYER_STATS[stat]);
  };
  return (
    <div className="menu__controls">
      <p className="menu__hint">
        {hint} {MIN_STAT} to {MAX_STAT}, starting at {DEFAULT_STAT}.
      </p>
      {STATS.map((stat: Stat) => (
        <label className="menu__field menu__stat" key={stat}>
          <span className="menu__stat-head">
            <strong>{STAT_NAMES[stat]}</strong>
            <span className="menu__stat-value">{stats[stat].toFixed(1)}</span>
          </span>
          {editable ? (
            <input type="range" min={MIN_STAT} max={MAX_STAT} step={1} value={stats[stat]} onChange={(event) => onChange(stat, Number(event.target.value))} />
          ) : (
            <span className="menu__stat-bar">
              <span style={{ width: `${((stats[stat] - MIN_STAT) / (MAX_STAT - MIN_STAT)) * 100}%` }} />
            </span>
          )}
          <span className="menu__stat-note">{statNote(stat, stats[stat])}</span>
          <span className="menu__stat-blurb">{STAT_BLURBS[stat]}</span>
        </label>
      ))}
      {editable && (
        <button type="button" className="menu__button" onClick={reset}>
          Reset to {DEFAULT_STAT}
        </button>
      )}
    </div>
  );
}
