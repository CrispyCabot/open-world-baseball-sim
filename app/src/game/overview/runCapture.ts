import { loadVehicleModels } from '../vehicles/vehicleModels.js';
import { baseCityScene } from './baseCityScene.js';
import type { CaptureOptions } from './CaptureOptions.js';
import { captureOverview } from './captureOverview.js';

const TYPES: Record<string, string> = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg' };

function number(params: URLSearchParams, name: string): number | undefined {
  const value = Number(params.get(name));
  return params.has(name) && Number.isFinite(value) ? value : undefined;
}

/** The ?capture=overview page: renders the base city and downloads it; scripts/capture-overview.mjs drives it. */
export async function runCapture(root: HTMLElement, params: URLSearchParams) {
  const format = params.get('format') ?? 'png';
  const type = TYPES[format] ?? 'image/png';
  root.textContent = 'Capturing the city overview...';
  try {
    const options: CaptureOptions = { type };
    for (const name of ['width', 'height', 'quality'] as const) {
      const value = number(params, name);
      if (value !== undefined) options[name] = value;
    }
    await loadVehicleModels();
    const blob = await captureOverview(baseCityScene, options);
    if (blob.type !== type) throw new Error(`This browser cannot encode ${type}.`);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `city-overview.${format}`;
    link.click();
    root.textContent = `Saved ${link.download} (${Math.round(blob.size / 1024)} KB).`;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    root.textContent = `Capture failed: ${message}`;
    document.body.dataset.captureError = message;
  }
}
