import { PLOTS, PLOT_NAMES, PLOT_PRICES, TIER_NAMES, formatMoney, plotTier, type Plot } from '@owbs/shared';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { plotSignTexture } from '../ballpark/management/canvases.js';
import { CURB_HEIGHT } from '../layout.js';
import { PLOT_SPECS } from './plots.js';

export type PlotMarkerState = 'forSale' | 'needed' | 'owned' | 'built';

const TONES: Record<Exclude<PlotMarkerState, 'built'>, string> = { forSale: '#59636b', needed: '#c98a12', owned: '#2f8a4b' };
const SIGN_WIDTH = 2.4;
const SIGN_HEIGHT = 1.3;
const OUTLINE = 0.5;

/** A sale sign and a painted outline round every plot the ballpark can buy, coloured by whether it is needed next. */
export class PlotMarkers {
  readonly group = new THREE.Group();
  readonly colliders: THREE.Box3[] = [];
  private readonly outlines = new Map<Plot, THREE.Mesh>();
  private readonly signs = new Map<Plot, { group: THREE.Group; canvas: HTMLCanvasElement; texture: THREE.CanvasTexture }>();
  private readonly tones = Object.fromEntries(
    Object.entries(TONES).map(([state, color]) => [state, new THREE.MeshStandardMaterial({ color, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })]),
  ) as Record<Exclude<PlotMarkerState, 'built'>, THREE.MeshStandardMaterial>;
  private readonly states = new Map<Plot, PlotMarkerState>();

  constructor() {
    const post = new THREE.MeshStandardMaterial({ color: '#2d3034', roughness: 0.5, metalness: 0.4 });
    for (const plot of PLOTS) {
      const { area, sign } = PLOT_SPECS[plot];
      const w = area.x1 - area.x0 - 2.4;
      const d = area.z1 - area.z0 - 2.4;
      const cx = (area.x0 + area.x1) / 2;
      const cz = (area.z0 + area.z1) / 2;
      const y = CURB_HEIGHT + 0.006;
      const strips = [
        new THREE.BoxGeometry(w, 0.01, OUTLINE).translate(cx, y, cz - d / 2),
        new THREE.BoxGeometry(w, 0.01, OUTLINE).translate(cx, y, cz + d / 2),
        new THREE.BoxGeometry(OUTLINE, 0.01, d).translate(cx - w / 2, y, cz),
        new THREE.BoxGeometry(OUTLINE, 0.01, d).translate(cx + w / 2, y, cz),
      ];
      const outline = new THREE.Mesh(mergeGeometries(strips), this.tones.forSale);
      outline.receiveShadow = true;
      this.group.add(outline);
      this.outlines.set(plot, outline);

      const board = new THREE.Group();
      board.position.set(sign.x, CURB_HEIGHT, sign.z);
      board.rotation.y = sign.heading;
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4, 0.1), post);
        leg.position.set(side * (SIGN_WIDTH / 2 - 0.15), 1.2, -0.06);
        leg.castShadow = true;
        board.add(leg);
      }
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 256;
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const face = new THREE.Mesh(new THREE.BoxGeometry(SIGN_WIDTH, SIGN_HEIGHT, 0.06), [
        post,
        post,
        post,
        post,
        new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8 }),
        post,
      ]);
      face.position.y = 1.75;
      face.castShadow = true;
      board.add(face);
      this.group.add(board);
      this.signs.set(plot, { group: board, canvas, texture });
      const half = SIGN_WIDTH / 2;
      const across = Math.abs(Math.sin(sign.heading)) > 0.5;
      this.colliders.push(
        new THREE.Box3(
          new THREE.Vector3(sign.x - (across ? 0.15 : half), CURB_HEIGHT, sign.z - (across ? half : 0.15)),
          new THREE.Vector3(sign.x + (across ? 0.15 : half), CURB_HEIGHT + 2.4, sign.z + (across ? half : 0.15)),
        ),
      );
    }
  }

  /** Repaints a plot's sign and outline; a built plot loses both. */
  set(plot: Plot, state: PlotMarkerState) {
    if (this.states.get(plot) === state) return;
    this.states.set(plot, state);
    const outline = this.outlines.get(plot);
    const sign = this.signs.get(plot);
    if (!outline || !sign) return;
    outline.visible = state !== 'built';
    sign.group.visible = state !== 'built';
    if (state === 'built') return;
    outline.material = this.tones[state];
    const tier = TIER_NAMES[plotTier(plot)];
    const lines: [string, string, string, string] =
      state === 'owned'
        ? ['YOUR PLOT', PLOT_NAMES[plot], 'Owned', `The park grows here at ${tier}`]
        : [state === 'needed' ? 'FOR SALE: NEEDED NEXT' : 'FOR SALE', PLOT_NAMES[plot], formatMoney(PLOT_PRICES[plot]), `Needed for ${tier}`];
    plotSignTexture(sign.canvas, lines, TONES[state]);
    sign.texture.needsUpdate = true;
  }

  /** The plot whose sign is within reach of a world point, if any. */
  near(x: number, z: number, reach: number): Plot | null {
    for (const plot of PLOTS) {
      if (this.states.get(plot) === 'built') continue;
      const { sign } = PLOT_SPECS[plot];
      if (Math.hypot(x - sign.x, z - sign.z) < reach) return plot;
    }
    return null;
  }
}
