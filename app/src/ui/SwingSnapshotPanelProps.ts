import type { SwingSnapshot } from '../game/batting/SwingSnapshot.js';

export interface SwingSnapshotPanelProps {
  snapshot: SwingSnapshot;
  /** Whether the minimap shows above the panel, which moves it down. */
  underMap: boolean;
}
