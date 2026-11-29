/** One look of the sky and its lights; the day and night cycle blends between them. */
export interface SkyMood {
  top: string;
  bottom: string;
  fog: string;
  /** Hemisphere light intensity. */
  sky: number;
  hemisphere: string;
  sun: number;
  sunColor: string;
  /** The haze round the sun, strongest at sunrise and sunset. */
  glow: string;
  glowStrength: number;
}
