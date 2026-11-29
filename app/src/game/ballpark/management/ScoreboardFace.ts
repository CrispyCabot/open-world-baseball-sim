import * as THREE from 'three';
import type { PracticeGameHud } from '../../practiceGame/PracticeGameHud.js';
import { paintGameScoreboard, paintScoreboard } from './canvases.js';
import type { ScoreboardStyle } from './StadiumPiece.js';

/** The canvas is this many pixels per unit of the 512 by 256 layout the painters draw in. */
const SHARPNESS = 2;

/** One scoreboard's canvas face: its painted look between games, and a practice game's live score while one is on. */
export class ScoreboardFace {
  readonly texture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D | null;

  constructor(
    private readonly style: ScoreboardStyle,
    private readonly background: string,
    private readonly accent: string,
  ) {
    const canvas = document.createElement('canvas');
    canvas.width = 512 * SHARPNESS;
    canvas.height = 256 * SHARPNESS;
    this.ctx = canvas.getContext('2d');
    this.ctx?.scale(SHARPNESS, SHARPNESS);
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.show(null);
  }

  show(game: PracticeGameHud | null) {
    const { ctx } = this;
    if (!ctx) return;
    if (game) paintGameScoreboard(ctx, this.style, this.background, this.accent, game);
    else paintScoreboard(ctx, this.style, this.background, this.accent);
    this.texture.needsUpdate = true;
  }
}
