import { formatMoney } from '@owbs/shared';
import type { ConcessionAction } from '../game/ballpark/concessions/ConcessionAction.js';
import type { ConcessionMenuRow } from '../game/ballpark/concessions/ConcessionMenuRow.js';
import type { ConcessionPanelProps } from './ConcessionPanelProps.js';
import { MomentumMeter } from './MomentumMeter.js';
import { momentumEffects } from './momentumEffects.js';
import { pressHandlers } from './pressHandlers.js';

function cents(amount: number): string {
  return Number.isInteger(amount) ? formatMoney(amount) : `$${amount.toFixed(2)}`;
}

function verdict(row: ConcessionMenuRow): string {
  const ratio = row.price / row.fair;
  if (ratio > 1.5) return 'far over what fans expect, few buy';
  if (ratio > 1.05) return 'over what fans expect, fewer buy';
  if (ratio < 0.8) return 'a bargain, more buy';
  return 'about what fans expect';
}

function MenuRow({ row, act }: { row: ConcessionMenuRow; act: (action: ConcessionAction) => void }) {
  const set = (price: number) => act({ kind: 'price', item: row.id, price });
  return (
    <div className="manage__facility">
      <div className="manage__facility-text">
        <strong>
          {row.name}
          {row.signature ? ' (signature)' : ''}
        </strong>
        <span>
          Fans expect about {cents(row.fair)}: {verdict(row)}. Wanted {row.wanted} a minute. Food costs {cents(row.foodCost)}.
        </span>
        <span className="stand__controls">
          <button type="button" className="game__option manage__buy" disabled={row.price <= row.min} aria-label={`Lower the ${row.name.toLowerCase()} price`} {...pressHandlers(() => set(row.price - 1))}>
            -
          </button>
          <span className="stand__price">{formatMoney(row.price)}</span>
          <button type="button" className="game__option manage__buy" disabled={row.price >= row.max} aria-label={`Raise the ${row.name.toLowerCase()} price`} {...pressHandlers(() => set(row.price + 1))}>
            +
          </button>
          <button type="button" className="game__option manage__buy" {...pressHandlers(() => set(Math.round(row.fair)))}>
            Fair price
          </button>
          {!row.signature && (
            <button type="button" className="game__option manage__buy" {...pressHandlers(() => act({ kind: 'remove', item: row.id }))}>
              Take off
            </button>
          )}
        </span>
      </div>
    </div>
  );
}

/** A ballpark concession stand's screen: its takings, its menu and prices, new items and its upgrades. */
export function ConcessionPanel({ view, note, onAction, onClose }: ConcessionPanelProps) {
  const { books } = view;
  const busy = view.wanted > view.service;
  const rows: [string, string][] = [
    ['Cash at the stand', formatMoney(books.cash)],
    ['Takings today', `${formatMoney(books.todayRevenue)}, ${books.todaySold} sold`],
    ['Takings all time', formatMoney(books.revenue)],
    ['Food and cups', formatMoney(books.foodCost)],
    ['Spent on upgrades and kit', formatMoney(books.spent)],
    ['Profit all time', formatMoney(books.profit)],
  ];
  return (
    <div className="game__panel">
      <div className="game__card menu manage" role="dialog" aria-label={view.title}>
        <div className="menu__row">
          <h2 className="menu__title">{view.title}</h2>
          <button type="button" className="menu__link" {...pressHandlers(onClose)}>
            Close
          </button>
        </div>
        <p className="manage__summary">
          {view.where}, {view.levels[view.level]?.name ?? ''} stand. You have {formatMoney(view.money)}.
        </p>
        {note && <p className="menu__notice">{note}</p>}

        <section className="manage__section">
          <h3>Takings</h3>
          <dl className="store__stats">
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <button type="button" className="game__option" disabled={books.cash <= 0} {...pressHandlers(() => onAction({ kind: 'takeProfits' }))}>
            {books.cash > 0 ? `Take ${formatMoney(books.cash)}` : 'No takings to take yet'}
          </button>
          {view.stands > 1 && (
            <button type="button" className="game__option" disabled={view.parkCash <= 0} {...pressHandlers(() => onAction({ kind: 'takeAll' }))}>
              Take {formatMoney(view.parkCash)} from all {view.stands} stands
            </button>
          )}
          <p className="manage__hint">
            {view.selling ? (
              <>
                A game is on: {view.fans.toLocaleString('en-US')} fans in the stands. Fans want {view.wanted} a minute and the counter serves {view.service}
                {busy ? ', so there is a queue: raise prices or upgrade the counter.' : '.'}
              </>
            ) : (
              'The stands only sell while a season, playoff or scouted game is on. Start one from the Team tab or the board.'
            )}
          </p>
        </section>

        <section className="manage__section">
          <h3>Team momentum</h3>
          <MomentumMeter momentum={view.momentum} />
          <p className="manage__hint">{momentumEffects(view.momentum)} Wins heat the team up and losses cool it down; the Team tab shows how.</p>
        </section>

        <section className="manage__section">
          <h3>
            Menu, {view.menu.length} of {view.slots} items
          </h3>
          {view.menu.map((row) => (
            <MenuRow key={row.id} row={row} act={onAction} />
          ))}
          <p className="manage__hint">Food and cups are paid out of every sale. Fans pay more at an upgraded stand and when the team is hot. The fair price is what fans at a game expect.</p>
        </section>

        <section className="manage__section">
          <h3>Add to the menu</h3>
          {view.options.map((option) => (
            <div key={option.id} className="manage__facility">
              <div className="manage__facility-text">
                <strong>{option.name}</strong>
                <span>Sells for about {formatMoney(option.price)}</span>
                {option.reason && <span className="manage__reason">{option.reason}</span>}
              </div>
              <button type="button" className="game__option manage__buy" disabled={!option.canAdd} {...pressHandlers(() => onAction({ kind: 'add', item: option.id }))}>
                {option.cost > 0 ? formatMoney(option.cost) : 'Add'}
              </button>
            </div>
          ))}
          <p className="manage__hint">Each item brings its own fans to the counter. Taking one off refunds nothing.</p>
        </section>

        <section className="manage__section">
          <h3>Upgrade the stand</h3>
          <ol className="manage__ladder">
            {view.levels.map((level, index) => (
              <li key={level.name} className={`manage__tier manage__tier--home${level.current ? ' manage__tier--current' : index === view.level + 1 ? ' manage__tier--next' : ''}`}>
                <span className="manage__tier-name">{level.name}</span>
                <span className="manage__tag">
                  {index === 0 ? 'Included' : level.done ? 'Done' : formatMoney(level.price)}, serves {level.service} a minute, {level.slots} items, x{level.quality} prices
                </span>
              </li>
            ))}
          </ol>
          {view.upgradePrice !== null ? (
            <button type="button" className="game__option" disabled={view.money + books.cash < view.upgradePrice} {...pressHandlers(() => onAction({ kind: 'upgrade' }))}>
              Upgrade for {formatMoney(view.upgradePrice)}
            </button>
          ) : (
            <p>This stand is fully upgraded.</p>
          )}
          <p className="manage__hint">Upgrades and new kit are paid from the stand's cash first, then your money. Each level brings more staff and a better look.</p>
        </section>
      </div>
    </div>
  );
}
