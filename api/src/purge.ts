import type { PurgeRequest } from './account/PurgeRequest.js';
import type { PurgeResult } from './account/PurgeResult.js';
import { deleteAllUserItems } from './db/profiles.js';

const SUB_PATTERN = /^[0-9a-f-]{36}$/i;

export async function handler(event: PurgeRequest): Promise<PurgeResult> {
  if (typeof event?.sub !== 'string' || !SUB_PATTERN.test(event.sub)) throw new Error('sub must be a Cognito user sub');
  const itemsDeleted = await deleteAllUserItems(event.sub);
  console.log(JSON.stringify({ msg: 'account purged', sub: event.sub, itemsDeleted }));
  return { itemsDeleted };
}
