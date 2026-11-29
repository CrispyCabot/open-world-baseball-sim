import type { SchedulePanelProps } from './SchedulePanelProps.js';

/** The pause menu's Schedule tab: every booked game, scouted and season, soonest first. */
export function SchedulePanel({ view }: SchedulePanelProps) {
  return (
    <div className="menu__stack">
      {view.entries.length === 0 ? (
        <p className="menu__hint">Nothing booked. Scouts watch your practice and training and may offer you a game; a season started at your own ballpark books its games here too.</p>
      ) : (
        <table className="team__table schedule__table">
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Game</th>
              <th scope="col">Stakes</th>
            </tr>
          </thead>
          <tbody>
            {view.entries.map((entry) => (
              <tr key={entry.id} className={entry.open ? 'team__next' : undefined}>
                <th scope="row">
                  {entry.day}, {entry.time}
                  {entry.open ? <span className="manage__tag">On now</span> : null}
                </th>
                <td>
                  <strong>{entry.kind}</strong> {entry.matchup}
                </td>
                <td>{entry.stakes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="manage__hint">{view.note}</p>
    </div>
  );
}
