import {
  ACCENT_COLORS,
  CAR_LOOK_FEES,
  CAR_LOOK_NAMES,
  CAR_LOOK_OWNER_SHARE,
  CAR_PAINTS,
  FRONT_KITS,
  GLOW_COLORS,
  HOOD_KITS,
  PAINT_FINISHES,
  RIDE_HEIGHTS,
  RIM_COLORS,
  SPOILERS,
  TINTS,
  WHEEL_STYLES,
  carLookPrice,
  formatMoney,
  type CarLook,
} from '@owbs/shared';
import { useState } from 'react';
import type { CarPanelProps } from './CarPanelProps.js';
import { pressHandlers } from './pressHandlers.js';

function Label({ text, fee }: { text: string; fee: number }) {
  return (
    <span className="barber__label">
      {text} <small>{formatMoney(fee)}</small>
    </span>
  );
}

function Colours({ label, value, colours, fee, none, onPick }: { label: string; value: string | null; colours: readonly string[]; fee: number; none: string; onPick: (colour: string | null) => void }) {
  return (
    <div className="barber__row">
      <Label text={label} fee={fee} />
      <div className="barber__swatches">
        <button type="button" aria-pressed={value === null} className={`barber__choice${value === null ? ' barber__choice--on' : ''}`} {...pressHandlers(() => onPick(null))}>
          {none}
        </button>
        {colours.map((colour) => {
          const on = value?.toLowerCase() === colour.toLowerCase();
          return (
            <button
              key={colour}
              type="button"
              aria-label={`${label} ${colour}`}
              aria-pressed={on}
              className={`barber__swatch${on ? ' barber__swatch--on' : ''}`}
              style={{ background: colour }}
              {...pressHandlers(() => onPick(colour))}
            />
          );
        })}
      </div>
    </div>
  );
}

function Choices<T extends string>({ label, value, options, names, fee, onPick }: { label: string; value: T; options: readonly T[]; names: Record<T, string>; fee: number; onPick: (option: T) => void }) {
  return (
    <div className="barber__row">
      <Label text={label} fee={fee} />
      <div className="barber__choices">
        {options.map((option) => (
          <button key={option} type="button" aria-pressed={value === option} className={`barber__choice${value === option ? ' barber__choice--on' : ''}`} {...pressHandlers(() => onPick(option))}>
            {names[option]}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The mechanic's lift: paint, kit, wheels and stance, shown on the car straight away and paid for only where they change. */
export function CarPanel({ title, name, money, saved, owner, sport, note, onPreview, onBuy, onClose }: CarPanelProps) {
  const [look, setLook] = useState<CarLook>(saved);
  const price = carLookPrice(saved, look, owner);
  const fee = (key: keyof CarLook) => Math.ceil(CAR_LOOK_FEES[key] * (owner ? CAR_LOOK_OWNER_SHARE : 1));
  const change = (next: Partial<CarLook>) => {
    const updated = { ...look, ...next };
    setLook(updated);
    onPreview(updated);
  };
  const wheelNames = { ...CAR_LOOK_NAMES.wheels, stock: sport ? 'Stock sport' : 'Stock' };
  return (
    <div className="game__panel barber">
      <div className="game__card menu manage barber__card" role="dialog" aria-label={title}>
        <div className="menu__row">
          <h2 className="menu__title">{title}</h2>
          <button type="button" className="menu__link" {...pressHandlers(onClose)}>
            Close
          </button>
        </div>
        <p className="manage__summary">
          Do up your {name} and pay for what you change{owner ? ', at half price in your own shop' : ''}. You have {formatMoney(money)}.
        </p>
        {note && <p className="menu__notice">{note}</p>}
        <section className="manage__section">
          <h3>Paint</h3>
          <Colours label="Colour" value={look.paint} colours={CAR_PAINTS} fee={fee('paint')} none="Factory" onPick={(paint) => change({ paint })} />
          <Choices label="Finish" value={look.finish} options={PAINT_FINISHES} names={CAR_LOOK_NAMES.finish} fee={fee('finish')} onPick={(finish) => change({ finish })} />
          <Colours label="Accent and trim" value={look.accent} colours={ACCENT_COLORS} fee={fee('accent')} none="Factory" onPick={(accent) => change({ accent })} />
        </section>
        <section className="manage__section">
          <h3>Body kit</h3>
          <Choices label="Spoiler" value={look.spoiler} options={SPOILERS} names={CAR_LOOK_NAMES.spoiler} fee={fee('spoiler')} onPick={(spoiler) => change({ spoiler })} />
          <Choices label="Front" value={look.front} options={FRONT_KITS} names={CAR_LOOK_NAMES.front} fee={fee('front')} onPick={(front) => change({ front })} />
          <Choices label="Side skirts" value={look.skirts ? 'on' : 'off'} options={['off', 'on'] as const} names={{ off: 'None', on: 'Skirts' }} fee={fee('skirts')} onPick={(skirts) => change({ skirts: skirts === 'on' })} />
          <Choices label="Hood" value={look.hood} options={HOOD_KITS} names={CAR_LOOK_NAMES.hood} fee={fee('hood')} onPick={(hood) => change({ hood })} />
        </section>
        <section className="manage__section">
          <h3>Wheels and stance</h3>
          <Choices label="Wheels" value={look.wheels} options={WHEEL_STYLES} names={wheelNames} fee={fee('wheels')} onPick={(wheels) => change({ wheels })} />
          <Colours label="Rim colour" value={look.rim} colours={RIM_COLORS} fee={fee('rim')} none="Factory" onPick={(rim) => change({ rim })} />
          <Choices label="Ride height" value={look.ride} options={RIDE_HEIGHTS} names={CAR_LOOK_NAMES.ride} fee={fee('ride')} onPick={(ride) => change({ ride })} />
          <Choices label="Window tint" value={look.tint} options={TINTS} names={CAR_LOOK_NAMES.tint} fee={fee('tint')} onPick={(tint) => change({ tint })} />
          <Colours label="Underglow" value={look.underglow} colours={GLOW_COLORS} fee={fee('underglow')} none="Off" onPick={(underglow) => change({ underglow })} />
        </section>
        <div className="barber__actions">
          <button type="button" className="game__option" disabled={price <= 0 || money < price} {...pressHandlers(() => onBuy(look))}>
            {price > 0 ? `Pay ${formatMoney(price)} for this work` : 'Pick something to change'}
          </button>
          <button
            type="button"
            className="game__option"
            disabled={price <= 0}
            {...pressHandlers(() => {
              setLook(saved);
              onPreview(saved);
            })}
          >
            Start over
          </button>
        </div>
      </div>
    </div>
  );
}
