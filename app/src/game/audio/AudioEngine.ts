import type { AudioSettings } from './AudioSettings.js';
import type { LoopDefinition } from './LoopDefinition.js';
import type { LoopHandle } from './LoopHandle.js';
import type { LoopOptions } from './LoopOptions.js';
import type { LoopSynth } from './LoopSynth.js';
import type { PlayOptions } from './PlayOptions.js';
import { LOOPS, SOUNDS } from './registry.js';
import { cleanAudioSettings, loadAudioSettings, saveAudioSettings } from './settings.js';
import { SOUND_BUSES, type SoundBus } from './SoundBus.js';
import type { SoundPosition } from './SoundPosition.js';

const BUS_VOICES: Readonly<Record<SoundBus, number>> = { effects: 16, ambience: 6, ui: 6 };
const MAX_LOOPS = 10;
const DEFAULT_RANGE = 60;
const DEFAULT_GAP_MS = 40;
const DEFAULT_MAX_VOICES = 3;
/** Time constant of every level change: quick enough to feel instant, slow enough never to click. */
const SMOOTH = 0.03;
const LOOP_FADE_IN = 0.08;
const PAN_WIDTH = 0.85;
const SILENT = 0.001;
/** A loop out of earshot only starts again above this, so one sitting at the edge does not flicker on and off. */
const AUDIBLE = 0.004;
const SUSPEND_DELAY_MS = 150;
const GESTURES = ['pointerdown', 'keydown', 'touchend'] as const;

function whiteNoise(ctx: BaseAudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Sliders read better on a squared curve: half way is about half as loud. */
function loudness(level: number): number {
  return level * level;
}

class LoopVoice implements LoopHandle {
  alive = true;
  volume = 1;
  pitch = 1;
  at: SoundPosition | null = null;
  nodes: { out: GainNode; pan: StereoPannerNode; synth: LoopSynth; gain: number; panValue: number; pitch: number } | null = null;

  constructor(
    readonly name: string,
    readonly definition: LoopDefinition | null,
    options: LoopOptions,
    private readonly refresh: (loop: LoopVoice) => void,
    private readonly end: (loop: LoopVoice, fade: number) => void,
  ) {
    this.take(options);
  }

  set(options: LoopOptions) {
    if (!this.alive) return;
    this.take(options);
    this.refresh(this);
  }

  stop(fade = 0.25) {
    if (!this.alive) return;
    this.alive = false;
    this.end(this, fade);
  }

  private take(options: LoopOptions) {
    if (options.volume !== undefined) this.volume = Math.max(0, options.volume);
    if (options.pitch !== undefined) this.pitch = Math.max(0.01, options.pitch);
    if (options.at !== undefined) this.at = options.at;
  }
}

/**
 * The game's one AudioContext and everything routed through it: one-shots and loops into the effects, ambience and ui
 * buses, then the master volume and a limiter. Use the shared `audio` instance from `audio.ts`.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly buses = new Map<SoundBus, GainNode>();
  private noise: AudioBuffer | null = null;
  private current: AudioSettings = loadAudioSettings();
  private hidden = false;
  private worldPaused = false;
  private readonly listener = { x: 0, z: 0, rightX: 1, rightZ: 0 };
  private readonly busVoices: Record<SoundBus, number> = { effects: 0, ambience: 0, ui: 0 };
  private readonly soundVoices = new Map<string, number>();
  private readonly lastPlayed = new Map<string, number>();
  private readonly loops = new Set<LoopVoice>();
  private loopsRunning = 0;
  private suspendTimer = 0;
  private readonly warned = new Set<string>();

  /** Starts the context on the first tap, click or key (browsers and the Android WebView start it suspended) and sleeps while the page is hidden. */
  install(target: Window) {
    const unlock = () => this.unlock();
    for (const type of GESTURES) target.addEventListener(type, unlock, { capture: true, passive: true });
    target.document.addEventListener('visibilitychange', () => {
      this.hidden = target.document.visibilityState === 'hidden';
      this.applyRunning();
    });
  }

  get settings(): AudioSettings {
    return { ...this.current };
  }

  /** Changes some of the player's levels, applies them smoothly and keeps them on this device. */
  configure(changes: Partial<AudioSettings>) {
    this.current = cleanAudioSettings({ ...this.current, ...changes });
    saveAudioSettings(this.current);
    this.applyLevels();
    this.applyRunning();
  }

  /** While the game is paused or a menu is open, effects and ambience fall silent and loops let go of their nodes; ui keeps playing. */
  setWorldPaused(paused: boolean) {
    if (paused === this.worldPaused) return;
    this.worldPaused = paused;
    this.applyLevels();
    this.refreshLoops();
  }

  /** Where the ears are and which way they face on the ground plane; call once a frame. */
  setListener(x: number, z: number, forwardX: number, forwardZ: number) {
    const listener = this.listener;
    listener.x = x;
    listener.z = z;
    const length = Math.hypot(forwardX, forwardZ);
    if (length > 1e-6) {
      listener.rightX = -forwardZ / length;
      listener.rightZ = forwardX / length;
    }
    this.refreshLoops();
  }

  /** Plays a one-shot by its full name, such as `ui.press`. Dropped quietly when muted, too far, too soon after the last or over the voice cap. */
  play(name: string, options: PlayOptions = {}) {
    const ctx = this.ctx;
    const noise = this.noise;
    if (!ctx || !noise || ctx.state !== 'running' || this.current.muted) return;
    const sound = SOUNDS.get(name);
    if (!sound) {
      this.warn(name);
      return;
    }
    const { bus } = sound;
    if (this.worldPaused && bus !== 'ui') return;
    const now = performance.now();
    if (now - (this.lastPlayed.get(name) ?? -Infinity) < (sound.gapMs ?? DEFAULT_GAP_MS)) return;
    if ((this.soundVoices.get(name) ?? 0) >= (sound.maxVoices ?? DEFAULT_MAX_VOICES) || this.busVoices[bus] >= BUS_VOICES[bus]) return;
    const placed = this.place(options.at, sound.range ?? DEFAULT_RANGE);
    const level = (options.volume ?? 1) * (sound.volume ?? 1) * placed.gain;
    if (level <= SILENT) return;
    this.lastPlayed.set(name, now);

    const out = ctx.createGain();
    out.gain.value = level;
    let tail: AudioNode = out;
    if (placed.pan !== 0) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = placed.pan;
      tail = out.connect(pan);
    }
    tail.connect(this.bus(bus));
    const vary = sound.vary ?? 0;
    const pitch = Math.max(0.01, (options.pitch ?? 1) * (1 + (Math.random() * 2 - 1) * vary));
    const at = ctx.currentTime + 0.005 + Math.max(0, options.delay ?? 0);
    const length = sound.play({ ctx, out, at, pitch, noise });

    this.count(bus, name, 1);
    window.setTimeout(
      () => {
        out.disconnect();
        tail.disconnect();
        this.count(bus, name, -1);
      },
      (at - ctx.currentTime + length + 0.1) * 1000,
    );
  }

  /** Starts a loop by its full name and hands back its handle. Safe before the first tap: it starts by itself once sound can play. */
  loop(name: string, options: LoopOptions = {}): LoopHandle {
    const definition = LOOPS.get(name) ?? null;
    if (!definition) this.warn(name);
    const loop = new LoopVoice(
      name,
      definition,
      options,
      (voice) => this.refreshLoop(voice),
      (voice, fade) => this.endLoop(voice, fade),
    );
    if (definition) {
      this.loops.add(loop);
      this.refreshLoop(loop);
    }
    return loop;
  }

  /** Stops every loop, for when a game is thrown away. */
  stopLoops() {
    for (const loop of [...this.loops]) loop.stop(0.2);
  }

  private unlock() {
    if (!this.ctx) this.build();
    const ctx = this.ctx;
    if (ctx && ctx.state !== 'running' && this.shouldRun) void ctx.resume().catch(() => undefined);
  }

  private build() {
    const Context = window.AudioContext as typeof AudioContext | undefined;
    if (!Context) return;
    let ctx: AudioContext;
    try {
      ctx = new Context();
    } catch {
      return;
    }
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.25;
    limiter.connect(ctx.destination);
    const master = ctx.createGain();
    master.connect(limiter);
    for (const bus of SOUND_BUSES) {
      const gain = ctx.createGain();
      gain.connect(master);
      this.buses.set(bus, gain);
    }
    ctx.addEventListener('statechange', () => {
      if (ctx.state === 'running') this.refreshLoops();
    });
    this.ctx = ctx;
    this.master = master;
    this.noise = whiteNoise(ctx);
    this.applyLevels(true);
  }

  private get shouldRun(): boolean {
    return !this.hidden && !this.current.muted;
  }

  private bus(bus: SoundBus): GainNode {
    const node = this.buses.get(bus);
    if (!node) throw new Error(`No ${bus} bus`);
    return node;
  }

  private applyLevels(immediate = false) {
    const { ctx, master } = this;
    if (!ctx || !master) return;
    const set = (param: AudioParam, value: number) => {
      if (immediate) param.value = value;
      else param.setTargetAtTime(value, ctx.currentTime, SMOOTH);
    };
    const settings = this.current;
    set(master.gain, settings.muted ? 0 : loudness(settings.master));
    for (const bus of SOUND_BUSES) set(this.bus(bus).gain, bus !== 'ui' && this.worldPaused ? 0 : loudness(settings[bus]));
  }

  /** Suspends the context while hidden or muted, which saves battery on phones, after the master has had time to fade. */
  private applyRunning() {
    const ctx = this.ctx;
    if (!ctx) return;
    window.clearTimeout(this.suspendTimer);
    if (this.shouldRun) {
      if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
      return;
    }
    this.suspendTimer = window.setTimeout(() => {
      if (!this.shouldRun && ctx.state === 'running') void ctx.suspend().catch(() => undefined);
    }, SUSPEND_DELAY_MS);
  }

  private place(at: SoundPosition | null | undefined, range: number): { gain: number; pan: number } {
    if (!at) return { gain: 1, pan: 0 };
    const { listener } = this;
    const dx = at.x - listener.x;
    const dz = at.z - listener.z;
    const distance = Math.hypot(dx, dz);
    if (distance >= range) return { gain: 0, pan: 0 };
    const near = 1 - distance / range;
    const side = distance > 0.01 ? (dx * listener.rightX + dz * listener.rightZ) / distance : 0;
    return { gain: near * near, pan: side * PAN_WIDTH * Math.min(1, distance / 4) };
  }

  private count(bus: SoundBus, name: string, step: number) {
    this.busVoices[bus] += step;
    this.soundVoices.set(name, (this.soundVoices.get(name) ?? 0) + step);
  }

  private refreshLoops() {
    for (const loop of this.loops) this.refreshLoop(loop);
  }

  private refreshLoop(loop: LoopVoice) {
    const { definition, nodes } = loop;
    const ctx = this.ctx;
    if (!definition || !ctx) return;
    const placed = this.place(loop.at, definition.range ?? DEFAULT_RANGE);
    const level = loop.volume * (definition.volume ?? 1) * placed.gain;
    const held = this.worldPaused && definition.bus !== 'ui';
    if (!nodes) {
      if (held || level <= AUDIBLE || ctx.state !== 'running' || !this.noise || this.loopsRunning >= MAX_LOOPS) return;
      const now = ctx.currentTime;
      const out = ctx.createGain();
      out.gain.value = 0;
      const pan = ctx.createStereoPanner();
      pan.pan.value = placed.pan;
      out.connect(pan).connect(this.bus(definition.bus));
      const synth = definition.build({ ctx, out, at: now, pitch: loop.pitch, noise: this.noise });
      out.gain.setTargetAtTime(level, now, LOOP_FADE_IN);
      loop.nodes = { out, pan, synth, gain: level, panValue: placed.pan, pitch: loop.pitch };
      this.loopsRunning++;
      return;
    }
    if (held || level <= SILENT) {
      this.release(loop, 0.15);
      return;
    }
    const now = ctx.currentTime;
    if (Math.abs(level - nodes.gain) > 0.002) {
      nodes.out.gain.setTargetAtTime(level, now, SMOOTH);
      nodes.gain = level;
    }
    if (Math.abs(placed.pan - nodes.panValue) > 0.01) {
      nodes.pan.pan.setTargetAtTime(placed.pan, now, SMOOTH);
      nodes.panValue = placed.pan;
    }
    if (Math.abs(loop.pitch - nodes.pitch) > 0.002) {
      nodes.synth.setPitch(loop.pitch, now);
      nodes.pitch = loop.pitch;
    }
  }

  private endLoop(loop: LoopVoice, fade: number) {
    this.loops.delete(loop);
    this.release(loop, fade);
  }

  private release(loop: LoopVoice, fade: number) {
    const { nodes } = loop;
    const ctx = this.ctx;
    if (!nodes || !ctx) return;
    loop.nodes = null;
    this.loopsRunning--;
    const now = ctx.currentTime;
    const seconds = Math.max(0.02, fade);
    nodes.out.gain.setTargetAtTime(0, now, seconds / 4);
    nodes.synth.stop(now + seconds + 0.05);
    window.setTimeout(() => {
      nodes.out.disconnect();
      nodes.pan.disconnect();
    }, (seconds + 0.2) * 1000);
  }

  private warn(name: string) {
    if (!import.meta.env.DEV || this.warned.has(name)) return;
    this.warned.add(name);
    console.warn(`No sound called ${name}; add it to a file in game/audio/sounds/`);
  }
}
