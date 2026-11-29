import type { TeamLine } from '../game/practiceGame/TeamLine.js';
import type { GameScoreboardProps } from './GameScoreboardProps.js';
import { Lights } from './PitchingBoard.js';

function Row({ team }: { team: TeamLine }) {
  return (
    <tr className={team.batting ? 'scoreboard__batting' : undefined}>
      <th scope="row">{team.name}</th>
      {team.innings.map((runs, index) => (
        <td key={index}>{runs ?? ''}</td>
      ))}
      <td className="scoreboard__total">{team.runs}</td>
      <td>{team.hits}</td>
    </tr>
  );
}

export function GameScoreboard({ hud }: GameScoreboardProps) {
  const half = `${hud.top ? 'Top' : 'Bot'} ${hud.inning}`;
  return (
    <div className={`pitching__board scoreboard${hud.away.innings.length > 3 ? ' scoreboard--long' : ''}`}>
      <table className="scoreboard__line">
        <thead>
          <tr>
            <th scope="col" aria-label="Team" />
            {hud.away.innings.map((_, index) => (
              <th scope="col" key={index}>
                {hud.firstInning + index}
              </th>
            ))}
            <th scope="col">R</th>
            <th scope="col">H</th>
          </tr>
        </thead>
        <tbody>
          <Row team={hud.away} />
          <Row team={hud.home} />
        </tbody>
      </table>
      {hud.final ? (
        <div className="scoreboard__final">{hud.final}</div>
      ) : (
        <div className="pitching__row">
          <Lights label="B" lit={hud.balls} of={3} />
          <Lights label="S" lit={hud.strikes} of={2} />
          <Lights label="O" lit={hud.outs} of={2} />
          <span className="scoreboard__bases" aria-label="Runners on base">
            {[1, 0, 2].map((base) => (
              <span key={base} className={`scoreboard__base scoreboard__base--${base + 1}${hud.bases[base] ? ' scoreboard__base--on' : ''}`} />
            ))}
          </span>
          <span className="pitching__inning">{half}</span>
        </div>
      )}
      <div className="pitching__line">
        You: {hud.position}
        {hud.entire ? ' · Every pitch' : ''}
        {hud.final ? '' : ` · Up: ${hud.batter}`}
      </div>
      {hud.lastPlay && <div className="scoreboard__play">{hud.lastPlay}</div>}
    </div>
  );
}
