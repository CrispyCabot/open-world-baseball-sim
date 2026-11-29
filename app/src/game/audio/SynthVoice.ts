/** What a sound's synth gets: connect everything to `out` and schedule it from `at`, with every frequency times `pitch`. */
export interface SynthVoice {
  ctx: BaseAudioContext;
  out: AudioNode;
  at: number;
  pitch: number;
  /** One second of shared white noise to loop from; never write to it. */
  noise: AudioBuffer;
}
