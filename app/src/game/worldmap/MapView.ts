/** Where the full-screen map looks: its center in world metres, CSS pixels per metre, and the canvas size in CSS pixels. */
export interface MapView {
  x: number;
  z: number;
  scale: number;
  width: number;
  height: number;
}
