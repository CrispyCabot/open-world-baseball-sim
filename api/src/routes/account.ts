import type { Hono } from 'hono';
import type { AuthedEnv } from '../AuthedEnv.js';
import { requestAccountDeletion } from '../account/accountDeletion.js';
import { ApiError } from '../errors.js';

const NOT_DELETED =
  "Your account couldn't be deleted right now. Nothing was removed from your sign-in; try again in a few minutes.";

export function registerAccountRoutes(app: Hono<AuthedEnv>): void {
  app.delete('/account', async (c) => {
    const { sub, clientId } = c.get('user');
    const mcpClientId = process.env.MCP_CLIENT_ID;
    if (mcpClientId !== undefined && mcpClientId !== '' && clientId === mcpClientId) {
      throw new ApiError(403, 'forbidden', 'Delete your account from the game, not from a connector.');
    }
    const result = await requestAccountDeletion(sub).catch((err: unknown) => {
      console.error(JSON.stringify({ msg: 'account deletion call failed', sub, error: String(err) }));
      return null;
    });
    if (result?.deleted !== true) {
      if (result !== null) console.error(JSON.stringify({ msg: 'account not deleted', sub, failed: result.failed }));
      throw new ApiError(503, 'account_not_deleted', NOT_DELETED);
    }
    return c.body(null, 204);
  });
}
