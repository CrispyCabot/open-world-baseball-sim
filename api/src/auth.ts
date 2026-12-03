import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { createMiddleware } from 'hono/factory';
import type { AuthedEnv } from './AuthedEnv.js';
import type { AuthedUser } from './AuthedUser.js';
import { ApiError } from './errors.js';

export type TokenVerifier = (token: string) => Promise<AuthedUser>;

function bearer(header: string | undefined): string | null {
  return header !== undefined && header.startsWith('Bearer ') ? header.slice('Bearer '.length) : null;
}

export function createAuthMiddleware(verify: TokenVerifier) {
  return createMiddleware<AuthedEnv>(async (c, next) => {
    const token = bearer(c.req.header('Authorization'));
    if (token === null) throw new ApiError(401, 'unauthorized', 'Missing bearer token');
    try {
      c.set('user', await verify(token));
    } catch {
      throw new ApiError(401, 'unauthorized', 'Invalid token');
    }
    await next();
  });
}

// Built lazily so importing this module never needs USER_POOL_ID to be set.
// Accepts access tokens from the web client and from the Claude connector's client.
export function cognitoVerifier(): TokenVerifier {
  let verifier: ReturnType<typeof build> | undefined;
  function build() {
    const clientIds = [process.env.USER_POOL_CLIENT_ID ?? '', process.env.MCP_CLIENT_ID ?? ''].filter((id) => id !== '');
    return CognitoJwtVerifier.create({
      userPoolId: process.env.USER_POOL_ID ?? '',
      tokenUse: 'access',
      clientId: clientIds,
    });
  }
  return async (token) => {
    verifier ??= build();
    const payload = await verifier.verify(token);
    return { sub: payload.sub, username: String(payload.username), clientId: payload.client_id };
  };
}
