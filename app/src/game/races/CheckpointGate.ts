import * as THREE from 'three';
import type { GroundPoint } from '../navigation/GroundPoint.js';

/** Metres before the crossing the gate stands, on the road the racers come in on, and either side of its middle. */
const BACK = 8;
const HALF_WIDTH = 7.4;
const HEIGHT = 5.6;
const BANNER = 1.3;
const CHECKPOINT_COLOUR = '#f2c14e';

function checkerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    for (let column = 0; column < 16; column++) {
      for (let row = 0; row < 2; row++) {
        ctx.fillStyle = (column + row) % 2 === 0 ? '#f4f2ec' : '#141414';
        ctx.fillRect(column * 16, row * 16, 16, 16);
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The arch over the road at the next checkpoint: yellow, or chequered at the finish. */
export class CheckpointGate {
  readonly group = new THREE.Group();
  private readonly banner: THREE.Mesh;
  private readonly checkpoint = new THREE.MeshBasicMaterial({ color: CHECKPOINT_COLOUR });
  private readonly finish = new THREE.MeshBasicMaterial({ map: checkerTexture() });

  constructor() {
    const post = new THREE.BoxGeometry(0.35, HEIGHT, 0.35);
    for (const side of [-1, 1]) {
      const mesh = new THREE.Mesh(post, this.checkpoint);
      mesh.position.set(side * HALF_WIDTH, HEIGHT / 2, 0);
      this.group.add(mesh);
    }
    this.banner = new THREE.Mesh(new THREE.BoxGeometry(HALF_WIDTH * 2 + 0.35, BANNER, 0.15), this.checkpoint);
    this.banner.position.set(0, HEIGHT - BANNER / 2, 0);
    this.group.add(this.banner);
    this.group.visible = false;
  }

  /** Stands the gate across the road from `from` just before the crossing at `at`. */
  show(at: GroundPoint, from: GroundPoint, finish: boolean) {
    const heading = Math.atan2(at.x - from.x, at.z - from.z);
    this.group.position.set(at.x - Math.sin(heading) * BACK, 0, at.z - Math.cos(heading) * BACK);
    this.group.rotation.y = heading;
    this.banner.material = finish ? this.finish : this.checkpoint;
    this.group.visible = true;
  }

  hide() {
    this.group.visible = false;
  }

  dispose() {
    this.finish.map?.dispose();
    this.finish.dispose();
    this.checkpoint.dispose();
    for (const child of this.group.children) if (child instanceof THREE.Mesh) child.geometry.dispose();
  }
}
