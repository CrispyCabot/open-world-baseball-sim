import type { SnapshotRect } from './SnapshotRect.js';

/**
 * One swing frozen at its contact frame, as the catcher sees it: x to the right on screen, y up, in the
 * batting context's own units (metres at the plate). Any batting mode can fill one for the snapshot panel.
 */
export interface SwingSnapshot {
  /** Goes up with every swing anywhere, so a view can tell a new swing from the last. */
  id: number;
  /** The area the diagram shows. */
  frame: SnapshotRect;
  zone: SnapshotRect | null;
  ball: [number, number];
  ballRadius: number;
  sweetSpot: [number, number];
  /** The bat's outline in two parts; a round bat has only a barrel. */
  barrel: [number, number][];
  handle: [number, number][];
  /** 0..1 swing load, or null where the swing has no power. */
  power: number | null;
  /** Seconds the bat came through square after the ball arrived; negative is early. */
  timing: number;
  /** Timing within window can still meet the ball; within perfect counts as square. */
  window: number;
  perfect: number;
  contact: boolean;
}
