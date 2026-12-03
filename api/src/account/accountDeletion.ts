import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import type { AccountDeletionResult } from './AccountDeletionResult.js';

export const PROJECT = 'open-world-baseball-sim';

let cached: LambdaClient | undefined;

function functionName(): string {
  const name = process.env.ACCOUNT_DELETION_FUNCTION;
  if (name === undefined || name === '') throw new Error('ACCOUNT_DELETION_FUNCTION is not set');
  return name;
}

/** Runs the shared account-deletion Lambda, which purges every app and then removes the Cognito user. */
export async function requestAccountDeletion(sub: string): Promise<AccountDeletionResult> {
  cached ??= new LambdaClient({});
  const result = await cached.send(
    new InvokeCommand({
      FunctionName: functionName(),
      InvocationType: 'RequestResponse',
      Payload: new TextEncoder().encode(JSON.stringify({ sub, requestedBy: PROJECT })),
    }),
  );
  const body = result.Payload === undefined ? '' : new TextDecoder().decode(result.Payload);
  if (result.FunctionError !== undefined) throw new Error(`${result.FunctionError}: ${body}`);
  return JSON.parse(body) as AccountDeletionResult;
}
