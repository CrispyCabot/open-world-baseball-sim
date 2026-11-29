import {
  BARBER_FEES,
  CLOTHING_COLORS,
  FACIAL_HAIR,
  FACIAL_HAIR_NAMES,
  HAIR_COLORS,
  HAIR_STYLES,
  HAIR_STYLE_NAMES,
  SKIN_TONES,
  barberPrice,
  formatMoney,
  type Appearance,
} from '@owbs/shared';
import { useState } from 'react';
import type { BarberPanelProps } from './BarberPanelProps.js';
import { pressHandlers } from './pressHandlers.js';

type ColourKey = 'skin' | 'hair' | 'shirt' | 'pants' | 'shoes' | 'capColor';

function Swatches({ label, value, colours, fee, onPick }: { label: string; value: string; colours: readonly string[]; fee: number; onPick: (colour: string) => void }) {
  return (
    <div className="barber__row">
      <span className="barber__label">
        {label} <small>{formatMoney(fee)}</small>
      </span>
      <div className="barber__swatches">
        {colours.map((colour) => (
          <button
            key={colour}
            type="button"
            aria-label={`${label} ${colour}`}
            aria-pressed={value.toLowerCase() === colour.toLowerCase()}
            className={`barber__swatch${value.toLowerCase() === colour.toLowerCase() ? ' barber__swatch--on' : ''}`}
            style={{ background: colour }}
            {...pressHandlers(() => onPick(colour))}
          />
        ))}
      </div>
    </div>
  );
}

function Choices<T extends string>({ label, value, options, names, fee, onPick }: { label: string; value: T; options: readonly T[]; names: Record<T, string>; fee: number; onPick: (option: T) => void }) {
  return (
    <div className="barber__row">
      <span className="barber__label">
        {label} <small>{formatMoney(fee)}</small>
      </span>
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

/** The barber's chair: pick a look, see it on the player straight away and pay only for what changed. */
export function BarberPanel({ title, money, saved, note, onPreview, onBuy, onClose }: BarberPanelProps) {
  const [look, setLook] = useState<Appearance>(saved);
  const price = barberPrice(saved, look);
  const change = (next: Partial<Appearance>) => {
    const updated = { ...look, ...next };
    setLook(updated);
    onPreview(updated);
  };
  const colour = (key: ColourKey, label: string, colours: readonly string[]) => (
    <Swatches label={label} value={look[key]} colours={colours} fee={BARBER_FEES[key]} onPick={(value) => change({ [key]: value })} />
  );
  return (
    <div className="game__panel barber">
      <div className="game__card menu manage barber__card" role="dialog" aria-label={title}>
        <div className="menu__row">
          <h2 className="menu__title">{title}</h2>
          <button type="button" className="menu__link" {...pressHandlers(onClose)}>
            Close
          </button>
        </div>
        <p className="manage__summary">Pick a new look and pay for what you change. You have {formatMoney(money)}.</p>
        {note && <p className="menu__notice">{note}</p>}
        <section className="manage__section">
          <Choices label="Haircut" value={look.hairStyle} options={HAIR_STYLES} names={HAIR_STYLE_NAMES} fee={BARBER_FEES.hairStyle} onPick={(hairStyle) => change({ hairStyle })} />
          {colour('hair', 'Hair colour', HAIR_COLORS)}
          <Choices label="Facial hair" value={look.facialHair} options={FACIAL_HAIR} names={FACIAL_HAIR_NAMES} fee={BARBER_FEES.facialHair} onPick={(facialHair) => change({ facialHair })} />
          {colour('skin', 'Skin tone', SKIN_TONES)}
          {colour('shirt', 'Shirt', CLOTHING_COLORS)}
          {colour('pants', 'Trousers', CLOTHING_COLORS)}
          {colour('shoes', 'Shoes', CLOTHING_COLORS)}
          <Choices label="Cap" value={look.cap ? 'on' : 'off'} options={['off', 'on'] as const} names={{ off: 'No cap', on: 'Cap' }} fee={BARBER_FEES.cap} onPick={(cap) => change({ cap: cap === 'on' })} />
          {look.cap && colour('capColor', 'Cap colour', CLOTHING_COLORS)}
        </section>
        <div className="barber__actions">
          <button type="button" className="game__option" disabled={price <= 0 || money < price} {...pressHandlers(() => onBuy(look))}>
            {price > 0 ? `Pay ${formatMoney(price)} for this look` : 'Pick something to change'}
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
