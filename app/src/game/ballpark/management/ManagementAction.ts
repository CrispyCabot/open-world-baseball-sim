import type { TeamAction } from '../../team/TeamAction.js';
import type { Facility } from '@owbs/shared';

/** A purchase made from the management screen, or something done on its Team tab. */
export type ManagementAction = { kind: 'upgrade' } | { kind: 'facility'; facility: Facility } | { kind: 'team'; action: TeamAction };
