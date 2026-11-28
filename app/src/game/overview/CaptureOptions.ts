export interface CaptureOptions {
  width?: number;
  height?: number;
  /** Any type canvas.toBlob takes; PNG unless given. */
  type?: string;
  quality?: number;
  /** Compass direction the camera looks from, in radians: 0 is south, positive turns toward east. */
  yaw?: number;
  /** How steeply the camera looks down, in radians above the horizon. */
  pitch?: number;
  fov?: number;
  /** Share of the frame, 0 to 1, kept clear round the city. */
  margin?: number;
}
