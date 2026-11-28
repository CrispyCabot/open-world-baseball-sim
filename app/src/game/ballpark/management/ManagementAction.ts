import type { Facility } from '@owbs/shared';

/** A purchase made from the management screen. */
export type ManagementAction = { kind: 'upgrade' } | { kind: 'facility'; facility: Facility };
