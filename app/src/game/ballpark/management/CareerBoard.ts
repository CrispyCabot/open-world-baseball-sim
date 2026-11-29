import * as THREE from 'three';

const WIDTH = 1024;
const HEIGHT = 600;

/** A wall board that draws the player's own career rows, redrawn only when they change. */
export class CareerBoard {
  readonly mesh: THREE.Mesh;
  private readonly canvas = document.createElement('canvas');
  private readonly texture = new THREE.CanvasTexture(this.canvas);
  private readonly material: THREE.MeshBasicMaterial;
  private shown = '';

  constructor(
    width: number,
    height: number,
    private readonly plate: string,
    private readonly accent: string,
  ) {
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.material = new THREE.MeshBasicMaterial({ map: this.texture });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), this.material);
  }

  show(rows: [string, string][]) {
    const key = rows.map((row) => row.join(':')).join('|');
    if (key === this.shown) return;
    this.shown = key;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = this.plate;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.strokeStyle = this.accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, WIDTH - 28, HEIGHT - 28);
    ctx.fillStyle = this.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 70px system-ui, sans-serif';
    ctx.fillText('YOUR CAREER', WIDTH / 2, 92);
    ctx.fillRect(80, 146, WIDTH - 160, 4);
    const step = (HEIGHT - 210) / Math.max(1, rows.length);
    ctx.font = '700 50px system-ui, sans-serif';
    rows.forEach(([label, value], n) => {
      const y = 190 + step * (n + 0.5);
      ctx.fillStyle = '#f4f1e8';
      ctx.textAlign = 'left';
      ctx.fillText(label, 90, y);
      ctx.fillStyle = this.accent;
      ctx.textAlign = 'right';
      ctx.fillText(value, WIDTH - 90, y);
    });
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
  }
}
