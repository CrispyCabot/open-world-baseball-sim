import type { Plot } from '@owbs/shared';
import type { Area } from '../Area.js';

/** A city block the ballpark can buy, where its sale sign stands, and how to find it. */
export interface PlotSpec {
  id: Plot;
  block: { i: number; j: number };
  area: Area;
  sign: { x: number; z: number; heading: number };
  where: string;
}
