import { MAX_LEVEL, RATING_NAMES, TEAM_RATINGS, formatMoney, recruitPrice, type RosterPosition } from '@owbs/shared';
import { useState } from 'react';
import type { GamePosition } from '../game/practiceGame/GamePosition.js';
import { PLAYABLE, POSITION_NAMES } from '../game/practiceGame/lineup.js';
import type { RosterRow } from '../game/team/RosterRow.js';
import { MomentumMeter } from './MomentumMeter.js';
import { momentumEffects } from './momentumEffects.js';
import { pressHandlers } from './pressHandlers.js';
import type { TeamPanelProps } from './TeamPanelProps.js';

const SHORT_RATINGS = { batting: 'Bat', fielding: 'Fld', arm: 'Arm', speed: 'Spd', pitching: 'Pit' } as const;

function Recruit({ row, money, onSign }: { row: RosterRow; money: number; onSign: (level: number) => void }) {
  const [level, setLevel] = useState(Math.min(MAX_LEVEL, row.level + 1));
  const price = recruitPrice(level);
  const levels = Array.from({ length: MAX_LEVEL - row.level + 1 }, (_, n) => row.level + n);
  return (
    <div className="team__recruit">
      <label>
        Level{' '}
        <select value={level} onChange={(event) => setLevel(Number(event.target.value))}>
          {levels.map((option) => (
            <option key={option} value={option}>
              {option}: {formatMoney(recruitPrice(option))}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className="game__option manage__buy" disabled={money < price} {...pressHandlers(() => onSign(level))}>
        Sign for {formatMoney(price)}, {row.name} leaves
      </button>
    </div>
  );
}

export function TeamPanel({ view, onAction }: TeamPanelProps) {
  const [position, setPosition] = useState<GamePosition>('shortstop');
  const [recruiting, setRecruiting] = useState<RosterPosition | null>(null);
  const { next } = view;
  return (
    <>
      <p className="manage__summary">
        The {view.name}. You have {formatMoney(view.money)}.{view.championships.length > 0 ? ` Champions of: ${view.championships.join(', ')}.` : ''}
      </p>
      {view.status && <p className="manage__hint">{view.status}</p>}
      {view.upgradeNote && <p className="manage__reason">{view.upgradeNote}</p>}

      <section className="manage__section">
        <h3>Momentum</h3>
        <MomentumMeter momentum={view.momentum} />
        <p className="manage__hint">
          Wins raise it and losses lower it, recent games counting most; making the playoff and winning the championship add more, and a championship's lift
          lasts a few seasons{view.glow > 0 ? ` (+${view.glow} of it is from championships)` : ''}. A new season starts it halfway back to steady. {momentumEffects(view.momentum)}
        </p>
      </section>

      <section className="manage__section">
        <h3>Season{view.seasonTier ? `: ${view.seasonTier}` : ''}</h3>
        {next && (
          <div className="manage__next">
            <p>
              {next.title} against the {next.opponent}, level {next.opponentLevel}, {next.due ? 'on now' : `starts ${next.when}`}.
            </p>
            <p className="manage__hint">{next.stakes}. Leaving before the end counts as simulated.</p>
            {!next.due && <p className="manage__hint">Play and Simulate open at the start time. Walk onto the field then and this screen comes up.</p>}
            <label className="team__field">
              Play
              <select value={position} disabled={view.busy} onChange={(event) => setPosition(event.target.value as GamePosition)}>
                {PLAYABLE.map((option) => (
                  <option key={option} value={option}>
                    {POSITION_NAMES[option]}
                  </option>
                ))}
              </select>
            </label>
            <label className="menu__switch">
              <span>Play entire game: every pitch, not only the plays you are in</span>
              <input className="menu__switch-input" type="checkbox" role="switch" checked={view.entire} onChange={(event) => onAction({ kind: 'entire', entire: event.target.checked })} />
            </label>
            <div className="team__buttons">
              <button type="button" className="game__option" disabled={view.busy || next.queued || !next.due} {...pressHandlers(() => onAction({ kind: 'play', position }))}>
                {next.queued ? 'Waiting at the ballpark' : view.office ? 'Play it: walk into the ballpark' : 'Play it at the ballpark'}
              </button>
              <button type="button" className="game__option" disabled={view.busy || !next.due} {...pressHandlers(() => onAction({ kind: 'simulate' }))}>
                Simulate it
              </button>
            </div>
          </div>
        )}
        {view.canStart && (
          <div className="manage__next">
            <p>
              Four teams at the {view.tierName} level: yours and three bot teams. Each plays the others twice over seven innings, then the two best records meet in a
              playoff for the championship. Your games go on your schedule, a few a day.
            </p>
            <button type="button" className="game__option" disabled={view.busy} {...pressHandlers(() => onAction({ kind: 'startSeason' }))}>
              Start a {view.tierName} season
            </button>
          </div>
        )}
        {view.champion && <p>Champions: the {view.champion}.</p>}
        {view.standings.length > 0 && (
          <table className="team__table">
            <thead>
              <tr>
                <th scope="col">Team</th>
                <th scope="col">W</th>
                <th scope="col">L</th>
                <th scope="col">T</th>
                <th scope="col">Runs</th>
              </tr>
            </thead>
            <tbody>
              {view.standings.map((row) => (
                <tr key={row.team} className={row.team === 0 ? 'team__mine' : undefined}>
                  <th scope="row">{row.name}</th>
                  <td>{row.wins}</td>
                  <td>{row.losses}</td>
                  <td>{row.ties}</td>
                  <td>
                    {row.runsFor}-{row.runsAgainst}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {view.schedule.length > 0 && (
          <ol className="team__schedule">
            {view.schedule.map((game) => (
              <li key={game.number} className={`${game.mine ? 'team__mine' : ''}${game.next ? ' team__next' : ''}`}>
                <span>
                  {game.number === 0 ? 'Playoff: ' : ''}
                  {game.away} at {game.home}
                </span>
                <span className="manage__tag">{game.score ? `${game.score}${game.verdict ? ` ${game.verdict}` : ''}` : game.next ? 'Next' : ''}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="manage__section team__roster">
        <h3>Roster</h3>
        <p className="manage__hint">Training raises every rating of a player by one level. A recruit takes the place of the player at that position. Only the pitcher's Pitching counts.</p>
        {view.roster.map((row) => (
          <div key={row.position} className="team__player">
            <div className="team__player-head">
              <strong>
                {row.short} {row.name}
              </strong>
              <span className="manage__tag">Level {row.level}</span>
            </div>
            <div className="team__ratings">
              {TEAM_RATINGS.map((rating) => (
                <span key={rating} title={RATING_NAMES[rating]}>
                  {SHORT_RATINGS[rating]} {row.ratings[rating]}
                </span>
              ))}
            </div>
            <div className="team__buttons">
              <button type="button" className="game__option manage__buy" disabled={!row.canTrain} {...pressHandlers(() => onAction({ kind: 'train', position: row.position }))}>
                {row.trainPrice === null ? 'Top level' : `Train: ${formatMoney(row.trainPrice)}`}
              </button>
              <button type="button" className="game__option manage__buy" {...pressHandlers(() => setRecruiting(recruiting === row.position ? null : row.position))}>
                {recruiting === row.position ? 'Cancel' : 'Recruit'}
              </button>
            </div>
            {recruiting === row.position && (
              <Recruit
                key={row.name}
                row={row}
                money={view.money}
                onSign={(level) => {
                  setRecruiting(null);
                  onAction({ kind: 'recruit', position: row.position, level });
                }}
              />
            )}
          </div>
        ))}
      </section>
    </>
  );
}
