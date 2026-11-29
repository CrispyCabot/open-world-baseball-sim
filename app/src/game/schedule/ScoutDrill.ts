import type { Drill } from '@owbs/shared';
import type { Station } from '../training/stations.js';

/** The practices and training stations a scout can watch. */
export type ScoutDrill = Drill | Station;
