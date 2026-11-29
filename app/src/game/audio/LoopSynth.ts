/** A running loop's own nodes, which the engine starts, retunes and stops. */
export interface LoopSynth {
  setPitch(pitch: number, at: number): void;
  stop(at: number): void;
}
