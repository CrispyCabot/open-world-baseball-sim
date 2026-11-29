import { formatMoney } from '@owbs/shared';
import type { ReactNode } from 'react';
import type { StoreAction } from '../game/stores/StoreAction.js';
import type { StoreView } from '../game/stores/StoreView.js';
import { CrimeSection } from './CrimeSection.js';
import { pressHandlers } from './pressHandlers.js';
import type { StorePanelProps } from './StorePanelProps.js';

function minutes(seconds: number): string {
  return seconds >= 3600 ? `${Math.round(seconds / 360) / 10} h` : `${Math.max(1, Math.round(seconds / 60))} min`;
}

function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

function Stats({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="store__stats">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Button({ label, disabled = false, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <button type="button" className="game__option" disabled={disabled} {...pressHandlers(onPress)}>
      {label}
    </button>
  );
}

function StoreSection({ view, act }: { view: StoreView; act: (action: StoreAction) => void }) {
  const store = view.store;
  if (!store) return null;
  const money = view.money;
  const range = store.itemRange[0] === store.itemRange[1] ? formatMoney(store.itemRange[0]) : `${formatMoney(store.itemRange[0])} to ${formatMoney(store.itemRange[1])}`;
  const stats: [string, ReactNode][] = [
    ['Items sell for', range],
    ['Sells one about every', `${store.saleSeconds} s at 1x time`],
    ['Takings while stocked', `${formatMoney(store.hourly)} an hour at 1x`],
    ['On the walls', `${store.stocked} of ${store.capacity}`],
    ['Restock per item', formatMoney(store.unitCost)],
  ];
  if (!store.owned) {
    return (
      <section className="manage__section">
        <h3>Buy this store</h3>
        <Stats rows={[['Price', formatMoney(store.price)], ...stats, ['Full restock from empty', formatMoney(store.unitCost * store.capacity)]]} />
        <ol className="manage__ladder">
          {store.tiers.map((tier, index) => (
            <li key={tier.name} className={`manage__tier${index === 0 ? ' manage__tier--current' : ''}`}>
              <span className="manage__tier-name">{tier.name}</span>
              <span className="manage__tag">
                {index === 0 ? 'Included' : formatMoney(tier.price)}, x{tier.earnings} takings, x{tier.speed} speed
              </span>
            </li>
          ))}
        </ol>
        <Button label={`Buy for ${formatMoney(store.price)}`} disabled={money < store.price} onPress={() => act({ kind: 'buyStore' })} />
        {money < store.price && <p className="manage__reason">Not enough money</p>}
      </section>
    );
  }
  const books = store.books;
  const manager = store.manager;
  const cash = books?.cash ?? 0;
  const takeable = cash - (books?.float ?? 0);
  const restockShort = Math.max(0, store.restockPrice - cash);
  return (
    <section className="manage__section">
      <h3>Manage your store</h3>
      {books && (
        <>
          <Stats
            rows={[
              ['Cash in the store', formatMoney(books.cash)],
              ['Takings today', `${formatMoney(books.todayRevenue)}, ${books.todaySold} sold`],
              ['Takings all time', formatMoney(books.revenue)],
              ['Spent on restocks', formatMoney(books.restockSpent)],
              ['Paid to managers', formatMoney(books.managerPaid)],
              ['Profit all time', formatMoney(books.profit)],
              ['Items sold', `${books.sold}`],
            ]}
          />
          <Button label={takeable > 0 ? `Take ${formatMoney(takeable)} in profits` : 'No profits to take yet'} disabled={takeable <= 0} onPress={() => act({ kind: 'takeProfits' })} />
          <p className="manage__hint">
            {books.float > 0
              ? `Sales go into the store's cash. ${manager?.name ?? 'The manager'} keeps ${formatMoney(books.float)} of it to refill what has sold.`
              : "Sales go into the store's cash. Restocks are paid from it first, then from your money."}
          </p>
        </>
      )}
      {manager && (
        <>
          <Stats
            rows={[
              ['Manager', manager.hired ? manager.name : 'None'],
              ["Manager's cut", `${percent(manager.cut)} of what each sale makes over wholesale`],
            ]}
          />
          {manager.hired ? (
            <Button label={`Let ${manager.name} go`} onPress={() => act({ kind: 'fireManager' })} />
          ) : (
            <Button label={`Hire a manager for ${formatMoney(manager.fee)}`} disabled={money + cash < manager.fee} onPress={() => act({ kind: 'hireManager' })} />
          )}
          {manager.hired && manager.short > 0 && <p className="manage__reason">{`${manager.name} needs ${formatMoney(manager.short)} more in the store's cash to restock`}</p>}
          <p className="manage__hint">{`A manager restocks from the store's cash once the walls are down to ${percent(manager.restockBelow)} and never spends your own money, so Take profits leaves enough to refill what has sold. The hiring fee comes from the store's cash first.`}</p>
        </>
      )}
      <Stats rows={[['Look', store.tierName], ...stats, ['Campaign', store.marketingLeft > 0 ? `${minutes(store.marketingLeft)} left` : 'None running']]} />
      <ol className="manage__ladder">
        {store.tiers.map((tier, index) => (
          <li key={tier.name} className={`manage__tier manage__tier--home${tier.current ? ' manage__tier--current' : index === store.tier + 1 ? ' manage__tier--next' : ''}`}>
            <span className="manage__tier-name">{tier.name}</span>
            <span className="manage__tag">
              {index <= store.tier ? 'Done' : formatMoney(tier.price)}, x{tier.earnings} takings
            </span>
          </li>
        ))}
      </ol>
      {store.upgradePrice !== null && <Button label={`Upgrade for ${formatMoney(store.upgradePrice)}`} disabled={money < store.upgradePrice} onPress={() => act({ kind: 'upgrade' })} />}
      <Button
        label={store.restocking ? 'Restock truck on its way' : store.restockPrice > 0 ? `Restock for ${formatMoney(store.restockPrice)}` : 'Shelves are full'}
        disabled={store.restocking || store.restockPrice <= 0 || money < restockShort}
        onPress={() => act({ kind: 'restock' })}
      />
      <Button label={`Marketing campaign, ${formatMoney(store.marketingPrice)}: sells faster for 10 min`} disabled={money < store.marketingPrice} onPress={() => act({ kind: 'marketing' })} />
      <Button label={`Sell the store for ${formatMoney(store.refund)}`} disabled={store.restocking} onPress={() => act({ kind: 'sellStore' })} />
      <p className="manage__hint">Selling gives back what you paid for the store and its upgrades, plus its cash.</p>
    </section>
  );
}

function HomeSection({ view, act }: { view: StoreView; act: (action: StoreAction) => void }) {
  const home = view.home;
  if (!home) return null;
  const money = view.money;
  const ladder = (
    <ol className="manage__ladder">
      {home.tiers.map((tier, index) => (
        <li key={tier.name} className={`manage__tier manage__tier--home${tier.current ? ' manage__tier--current' : home.owned && index === home.tier + 1 ? ' manage__tier--next' : ''}`}>
          <span className="manage__tier-name">{tier.name}</span>
          <span className="manage__tag">
            {index === 0 ? 'Included' : home.owned && index <= home.tier ? 'Done' : formatMoney(tier.price)}, {tier.spots} parking {tier.spots === 1 ? 'spot' : 'spots'}
          </span>
          <span className="manage__tier-blurb">{tier.blurb}</span>
        </li>
      ))}
    </ol>
  );
  const garage: [string, ReactNode] = ['Garage', `${home.capacity} ${home.capacity === 1 ? 'car' : 'cars'} at most`];
  if (!home.owned) {
    return (
      <section className="manage__section">
        <h3>Buy this home</h3>
        <Stats rows={[['Price', formatMoney(home.price)], ['Footprint', home.size], garage, ['Floors', 'Garage, and a living room upstairs']]} />
        {ladder}
        <Button label={`Buy for ${formatMoney(home.price)}`} disabled={money < home.price} onPress={() => act({ kind: 'buyHome' })} />
        {money < home.price && <p className="manage__reason">Not enough money</p>}
      </section>
    );
  }
  return (
    <section className="manage__section">
      <h3>Your home</h3>
      <Stats rows={[['Look', home.tierName], ['Marked spots', `${home.spots}`], garage, ['In the garage', home.parked.length ? home.parked.join(', ') : 'Nothing yet']]} />
      {ladder}
      {home.upgradePrice !== null && <Button label={`Upgrade for ${formatMoney(home.upgradePrice)}`} disabled={money < home.upgradePrice} onPress={() => act({ kind: 'upgradeHome' })} />}
      <Button label={`Sell the home for ${formatMoney(home.refund)}`} disabled={home.sellReason !== ''} onPress={() => act({ kind: 'sellHome' })} />
      {home.sellReason && <p className="manage__reason">{home.sellReason}</p>}
      <p className="manage__hint">Drive in through the garage door; a car left in the garage stays there. The elevator at the back goes up to the living room. Selling gives back what you paid for the home and its upgrades.</p>
    </section>
  );
}

export function StorePanel({ view, note, onAction, onClose }: StorePanelProps) {
  const money = view.money;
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
          {view.subtitle}. You have {formatMoney(money)}.
        </p>
        {note && <p className="menu__notice">{note}</p>}
        {view.plotNote && <p className="manage__reason">{view.plotNote}.</p>}

        {view.floors.length > 0 && (
          <section className="manage__section">
            {view.floors.map((floor) => (
              <Button key={floor.floor} label={floor.current ? `${floor.label} (here)` : floor.label} disabled={floor.current} onPress={() => onAction({ kind: 'floor', floor: floor.floor })} />
            ))}
          </section>
        )}

        {view.car && (
          <section className="manage__section">
            <p>{view.car.blurb}</p>
            <Stats
              rows={[
                ['Price', view.car.special && view.car.price === 0 ? 'Free' : formatMoney(view.car.price)],
                ['Top speed', `${Math.round(view.car.topSpeed * 3.6)} km/h`],
                ['Acceleration', `${view.car.acceleration} m/s²`],
                ['Steering', `${Math.round(view.car.steering * 100)}`],
                ['Weight', `${view.car.mass} kg`],
                ['Toughness', `x${view.car.toughness}`],
                ['Boost', view.car.boost ? 'Yes' : 'No'],
                ['Colour', <span className="store__swatch" style={{ background: view.car.paint }} />],
              ]}
            />
            {view.car.special && view.car.price === 0 ? (
              <Button label="Drive it out, free in this game mode" onPress={() => onAction({ kind: 'buySpecial' })} />
            ) : (
              <Button label={`Buy and drive it out for ${formatMoney(view.car.price)}`} disabled={money < view.car.price} onPress={() => onAction({ kind: view.car?.special ? 'buySpecial' : 'buyCar' })} />
            )}
          </section>
        )}

        {view.garage && !view.garage.editing && (
          <section className="manage__section">
            <h3>Customize</h3>
            <p>{view.garage.reason || `Paint, body kit, wheels, tint, ride height and underglow for the ${view.garage.name}.`}</p>
            <Button label={`Customize the ${view.garage.name}`} disabled={!!view.garage.reason} onPress={() => onAction({ kind: 'customize' })} />
          </section>
        )}

        {view.rebuild.map((wreck) => (
          <section className="manage__section" key={wreck.id}>
            <h3>{wreck.towed ? 'Buy it back' : 'Tow and rebuild'}</h3>
            <p>
              {wreck.towed
                ? `Your ${wreck.name} was towed off. The mechanic finds the same car and has it waiting in the bay.`
                : `Your ${wreck.name} is a wreck. The mechanic tows it into the bay and rebuilds it to 100%.`}
            </p>
            <Button label={`${wreck.towed ? 'Buy it back' : 'Tow and rebuild'} for ${formatMoney(wreck.price)}`} disabled={money < wreck.price} onPress={() => onAction({ kind: 'rebuild', car: wreck.id })} />
          </section>
        ))}

        {view.repair && (
          <section className="manage__section">
            <h3>Repairs</h3>
            <Stats rows={[['Vehicle', view.repair.name], ['Health', `${view.repair.health}%`], ['Back to 100%', formatMoney(view.repair.price)]]} />
            <Button label={`Repair for ${formatMoney(view.repair.price)}`} disabled={!!view.repair.reason || money < view.repair.price} onPress={() => onAction({ kind: 'repair' })} />
            {view.repair.reason && <p className="manage__reason">{view.repair.reason}</p>}
          </section>
        )}

        {view.job && (
          <section className="manage__section">
            <h3>Delivery driver</h3>
            <p className="manage__hint">
              Drive pizzas across town. Each pays more the further and twistier the route, and the pay drops every second you take.
              {view.job.owned ? ` As the owner you also get ${formatMoney(view.job.ownerBonus)} a pizza.` : ` Owning the store adds ${formatMoney(view.job.ownerBonus)} a pizza.`}
            </p>
            {!view.job.hired ? (
              <Button label="Get a job as a delivery driver" onPress={() => onAction({ kind: 'hire' })} />
            ) : view.job.active ? (
              <>
                <p>Delivery on, paying {formatMoney(view.job.payout)} now.</p>
                <Button label="Cancel the delivery" onPress={() => onAction({ kind: 'cancelDelivery' })} />
              </>
            ) : (
              <>
                <p>{view.job.deliveries} delivered so far.</p>
                <Button label="Start a delivery" onPress={() => onAction({ kind: 'deliver' })} />
                <Button label="Quit the job" onPress={() => onAction({ kind: 'quit' })} />
              </>
            )}
          </section>
        )}

        {view.items.length > 0 && (
          <section className="manage__section">
            <h3>On the walls</h3>
            {view.items.map((item) => (
              <div key={item.slot} className="manage__facility">
                <div className="manage__facility-text">
                  <strong>{item.name}</strong>
                  <span>
                    {item.count} on the wall{item.carried > 0 ? `, ${item.carried} bought` : ''}
                  </span>
                </div>
                <button type="button" className="game__option manage__buy" disabled={money < item.price} {...pressHandlers(() => onAction({ kind: 'buyItem', slot: item.slot }))}>
                  {formatMoney(item.price)}
                </button>
              </div>
            ))}
          </section>
        )}

        <CrimeSection view={view} act={onAction} />
        <HomeSection view={view} act={onAction} />
        <StoreSection view={view} act={onAction} />
      </div>
    </div>
  );
}
