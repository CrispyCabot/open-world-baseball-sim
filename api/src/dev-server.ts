import { serve } from '@hono/node-server';
import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 8787);
const missing = ['TABLE_NAME', 'USER_POOL_ID', 'USER_POOL_CLIENT_ID'].filter((k) => (process.env[k] ?? '') === '');

if (missing.length > 0) {
  console.error(`Missing ${missing.join(', ')}. Run \`npm run dev:env\` first.`);
  process.exit(1);
}

serve({ fetch: createApp().fetch, port }, (info) => console.log(`api    http://localhost:${info.port}`));
