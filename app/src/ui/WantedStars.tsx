import { WANTED_LEVELS } from '@owbs/shared';
import type { WantedStarsProps } from './WantedStarsProps.js';

const STAR = 'M12 2.5l2.9 6.1l6.6.8l-4.9 4.6l1.3 6.6L12 17.3l-5.9 3.3l1.3-6.6l-4.9-4.6l6.6-.8Z';

const STATES = {
  responding: 'Police on the way',
  spotted: 'Spotted',
  searching: 'Searching',
  watched: 'They saw you go in',
  cooling: 'Cooling off',
  tased: 'Tased',
  jail: 'In jail',
} as const;

function describe(wanted: WantedStarsProps['wanted']): string {
  if (wanted.state === 'responding' && wanted.respondIn > 0) return `${STATES.responding}, ${wanted.respondIn} s`;
  if (wanted.state === 'cooling' && wanted.coolIn > 0) return `Cooling off, ${wanted.coolIn} s`;
  if ((wanted.state === 'searching' || wanted.state === 'watched') && wanted.lieLow > 0) return `${STATES[wanted.state]}, ${wanted.lieLow} s`;
  return STATES[wanted.state];
}

/** The wanted level as five stars, flashing while the police can see you and dimmed while they cool off, and what they know. */
export function WantedStars({ wanted }: WantedStarsProps) {
  const label = describe(wanted);
  return (
    <span className={`game__wanted game__wanted--${wanted.state}`} aria-label={`Wanted level ${wanted.level} of ${WANTED_LEVELS}. ${wanted.state === 'cooling' ? `Lost them. One star comes off in ${wanted.coolIn} seconds` : label}`}>
      <span className="game__wanted-stars">
        {Array.from({ length: WANTED_LEVELS }, (_, index) => (
          <svg
            key={index}
            viewBox="0 0 24 24"
            className={index >= wanted.level ? 'game__star' : index === wanted.level - 1 && wanted.state === 'cooling' ? 'game__star game__star--lit game__star--fading' : 'game__star game__star--lit'}
            aria-hidden="true"
          >
            <path d={STAR} />
          </svg>
        ))}
      </span>
      <span className="game__wanted-label">{label}</span>
    </span>
  );
}
