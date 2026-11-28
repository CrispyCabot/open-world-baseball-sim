import type { Controls } from '@owbs/shared';
import type { Input } from '../game/Input.js';

export interface ControlsPanelProps {
  input: Input;
  controls: Controls;
  onChange: (controls: Controls) => void;
}
