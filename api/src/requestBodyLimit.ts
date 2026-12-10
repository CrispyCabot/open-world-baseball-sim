import { bodyLimit } from 'hono/body-limit';

// A save's JSON can run larger than the 400 KB DynamoDB item it becomes, so this leaves room above that.
export const MAX_REQUEST_BODY_BYTES = 1024 * 1024;

export const requestBodyLimit = bodyLimit({
  maxSize: MAX_REQUEST_BODY_BYTES,
  onError: (c) => c.json({ error: { code: 'payload_too_large', message: 'Request body is too large' } }, 413),
});
