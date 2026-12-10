import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { AuthedEnv } from './AuthedEnv.js';
import { cognitoVerifier, createAuthMiddleware } from './auth.js';
import { errorHandler, notFound } from './errors.js';
import { registerMcpRoutes } from './mcp/routes.js';
import { registerOAuthRoutes } from './mcp/oauth.js';
import { registerAccountRoutes } from './routes/account.js';
import { registerProfileRoutes } from './routes/profiles.js';
import { requestBodyLimit } from './requestBodyLimit.js';

// The last two are the WebView origins of the Capacitor Android app, depending on its scheme setting.
const FIXED_ORIGINS = ['http://localhost:5173', 'capacitor://localhost', 'https://localhost'];

function allowedOrigins(): Set<string> {
  const configured = (process.env.WEB_ORIGINS ?? '').split(',').map((o) => o.trim());
  return new Set([...configured.filter((o) => o !== ''), ...FIXED_ORIGINS]);
}

export function createApp(): Hono<AuthedEnv> {
  const app = new Hono<AuthedEnv>();
  const origins = allowedOrigins();

  app.use(
    '*',
    cors({
      origin: (origin) => (origins.has(origin) ? origin : null),
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Authorization', 'Content-Type'],
    }),
  );
  app.use('*', requestBodyLimit);

  const verify = cognitoVerifier();
  const requireAuth = createAuthMiddleware(verify);
  app.use('/health', requireAuth);
  app.use('/profiles', requireAuth);
  app.use('/profiles/*', requireAuth);
  app.use('/account', requireAuth);

  app.get('/health', (c) => c.json({ status: 'ok' }));
  registerProfileRoutes(app);
  registerAccountRoutes(app);

  registerOAuthRoutes(app);
  registerMcpRoutes(app, verify, (request) => app.fetch(request));

  app.notFound(notFound);
  app.onError(errorHandler);
  return app;
}
