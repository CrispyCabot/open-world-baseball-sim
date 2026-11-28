import { mkdir, stat } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const app = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { values } = parseArgs({
  options: {
    out: { type: 'string', default: 'src/assets/city-overview.webp' },
    width: { type: 'string', default: '2560' },
    height: { type: 'string', default: '1440' },
    quality: { type: 'string', default: '0.82' },
  },
});
const out = resolve(app, values.out);
const format = extname(out).slice(1).toLowerCase();
const BUDGET_KB = 600;

const server = await createServer({ root: app, logLevel: 'warn', server: { host: '127.0.0.1', port: 5199 } });
await server.listen();
const base = server.resolvedUrls?.local[0];
let browser;
try {
  if (!base) throw new Error('The Vite dev server did not report a URL.');
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ acceptDownloads: true });
  page.on('console', (message) => console.log(`[page] ${message.text()}`));
  page.on('pageerror', (error) => console.error(`[page] ${error.message}`));
  const query = new URLSearchParams({ capture: 'overview', format, width: values.width, height: values.height, quality: values.quality });
  const download = page.waitForEvent('download', { timeout: 300_000 });
  const failure = page
    .waitForFunction(() => document.body.dataset.captureError, null, { timeout: 300_000 })
    .then(async (handle) => Promise.reject(new Error(`Capture failed: ${await handle.jsonValue()}`)));
  for (const pending of [download, failure]) pending.catch(() => undefined);
  await page.goto(`${base}?${query}`);
  const file = await Promise.race([download, failure]);
  await mkdir(dirname(out), { recursive: true });
  await file.saveAs(out);
  const kb = Math.round((await stat(out)).size / 1024);
  console.log(`Wrote ${out} (${kb} KB).`);
  if (kb > BUDGET_KB) console.warn(`That is over ${BUDGET_KB} KB; try a lower --quality or a smaller --width and --height.`);
} finally {
  await browser?.close();
  await server.close();
}
