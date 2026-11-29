import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { Impact } from './Impact.js';

const HEARD_DV = 1.2;
const CRASH_DV = 4;
const HEAVY_DV = 9;
const SCRAPE_SPEED = 4;

/** One hit sound for the frame's hardest impact, scaled by how hard it was and lower for heavy vehicles, else a scrape. */
export function playImpacts(impacts: readonly Impact[], count: number) {
  let hardest: Impact | null = null;
  let scrape: Impact | null = null;
  for (let n = 0; n < count; n++) {
    const impact = impacts[n];
    if (!impact) continue;
    if (impact.dv > (hardest?.dv ?? HEARD_DV)) hardest = impact;
    if (impact.scrape > (scrape?.scrape ?? SCRAPE_SPEED)) scrape = impact;
  }
  if (hardest) {
    const { dv, vehicle } = hardest;
    const name = dv > HEAVY_DV ? 'vehicles.crashHeavy' : dv > CRASH_DV ? 'vehicles.crash' : 'vehicles.bump';
    const volume = 0.4 + 0.6 * THREE.MathUtils.clamp((dv - HEARD_DV) / 12, 0, 1);
    const pitch = THREE.MathUtils.clamp((1500 / vehicle.mass) ** 0.18, 0.72, 1.1);
    audio.play(name, { volume, pitch, at: hardest });
  } else if (scrape) audio.play('vehicles.scrape', { volume: Math.min(1, scrape.scrape / 14), at: scrape });
}
