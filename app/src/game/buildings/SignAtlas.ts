import * as THREE from 'three';

const COLUMNS = 2;

/** One canvas holding many sign faces, so every sign it holds draws in a single call. */
export class SignAtlas {
  readonly material: THREE.MeshStandardMaterial;
  private readonly canvas = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly texture: THREE.CanvasTexture;
  private readonly rows: number;
  private used = 0;

  constructor(
    readonly cells: number,
    private readonly cellW = 512,
    private readonly cellH = 128,
  ) {
    this.rows = Math.max(1, Math.ceil(cells / COLUMNS));
    this.canvas.width = cellW * COLUMNS;
    this.canvas.height = cellH * this.rows;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.material = new THREE.MeshStandardMaterial({ map: this.texture, emissiveMap: this.texture, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.6, alphaTest: 0.5 });
  }

  /** Paints the next free cell and returns a plane of the given size showing it, facing +z. */
  sign(width: number, height: number, paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.Mesh | null {
    const ctx = this.ctx;
    if (!ctx || this.used >= this.rows * COLUMNS) return null;
    const index = this.used++;
    const col = index % COLUMNS;
    const row = Math.floor(index / COLUMNS);
    ctx.save();
    ctx.translate(col * this.cellW, row * this.cellH);
    ctx.beginPath();
    ctx.rect(0, 0, this.cellW, this.cellH);
    ctx.clip();
    paint(ctx, this.cellW, this.cellH);
    ctx.restore();
    this.texture.needsUpdate = true;
    const geometry = new THREE.PlaneGeometry(width, height);
    const uv = geometry.getAttribute('uv');
    const u0 = col / COLUMNS;
    const v1 = 1 - row / this.rows;
    for (let n = 0; n < uv.count; n++) uv.setXY(n, u0 + uv.getX(n) / COLUMNS, v1 - (1 - uv.getY(n)) / this.rows);
    return new THREE.Mesh(geometry, this.material);
  }

  dispose() {
    this.texture.dispose();
    this.material.dispose();
  }
}

/** A plain lettered sign: a coloured plate, a thin border and the name in bold capitals. */
export function letteredSign(text: string, plate: string, ink: string) {
  return (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = plate;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = 64;
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    while (size > 20 && ctx.measureText(text.toUpperCase()).width > w - 48) {
      size -= 4;
      ctx.font = `800 ${size}px system-ui, sans-serif`;
    }
    ctx.fillText(text.toUpperCase(), w / 2, h / 2 + 4);
  };
}
