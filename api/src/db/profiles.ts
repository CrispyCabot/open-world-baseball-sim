import { BatchWriteCommand, DeleteCommand, GetCommand, PutCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import {
  DEFAULT_GAME_MODE,
  profileSchema,
  profileSummarySchema,
  type CreateProfileRequest,
  type Profile,
  type ProfileSummary,
  type SaveProfileRequest,
  type UpdateProfileRequest,
} from '@owbs/shared';
import { docClient, tableName } from './client.js';

const PROFILE_SK_PREFIX = 'PROFILE#';

const userPk = (sub: string) => `USER#${sub}`;
const profileSk = (id: string) => `${PROFILE_SK_PREFIX}${id}`;
const key = (sub: string, id: string) => ({ PK: userPk(sub), SK: profileSk(id) });

const SUMMARY_ATTRIBUTES = ['id', 'name', 'autosave', 'mode', 'money', 'playSeconds', 'createdAt', 'updatedAt'];

function isConditionFailure(err: unknown): boolean {
  return err instanceof Error && err.name === 'ConditionalCheckFailedException';
}

/** A save that failed its condition on an item that exists hit the mode lock rather than a missing profile. */
function failedOnExisting(err: unknown): boolean {
  return isConditionFailure(err) && (err as { Item?: unknown }).Item !== undefined;
}

/** What saveProfile returns when the save holds a different game mode from the profile's. */
export const MODE_LOCKED = 'modeLocked';

export async function countProfiles(sub: string): Promise<number> {
  let count = 0;
  let start: Record<string, unknown> | undefined;
  do {
    const result = await docClient().send(
      new QueryCommand({
        TableName: tableName(),
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
        ExpressionAttributeValues: { ':pk': userPk(sub), ':sk': PROFILE_SK_PREFIX },
        Select: 'COUNT',
        ...(start === undefined ? {} : { ExclusiveStartKey: start }),
      }),
    );
    count += result.Count ?? 0;
    start = result.LastEvaluatedKey;
  } while (start !== undefined);
  return count;
}

export async function listProfiles(sub: string): Promise<ProfileSummary[]> {
  const items: Record<string, unknown>[] = [];
  let start: Record<string, unknown> | undefined;
  do {
    const result = await docClient().send(
      new QueryCommand({
        TableName: tableName(),
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
        ExpressionAttributeValues: { ':pk': userPk(sub), ':sk': PROFILE_SK_PREFIX },
        ProjectionExpression: SUMMARY_ATTRIBUTES.map((_, i) => `#a${i}`).join(', '),
        ExpressionAttributeNames: Object.fromEntries(SUMMARY_ATTRIBUTES.map((name, i) => [`#a${i}`, name])),
        ...(start === undefined ? {} : { ExclusiveStartKey: start }),
      }),
    );
    items.push(...(result.Items ?? []));
    start = result.LastEvaluatedKey;
  } while (start !== undefined);
  return items
    .map((item) => profileSummarySchema.parse(item))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function createProfile(sub: string, input: CreateProfileRequest): Promise<Profile> {
  const now = new Date().toISOString();
  const profile: Profile = {
    id: crypto.randomUUID(),
    name: input.name,
    autosave: true,
    mode: input.snapshot.mode,
    money: input.snapshot.money,
    playSeconds: input.snapshot.playSeconds,
    createdAt: now,
    updatedAt: now,
    controls: input.controls,
    snapshot: input.snapshot,
  };
  await docClient().send(
    new PutCommand({
      TableName: tableName(),
      Item: { ...key(sub, profile.id), ...profile },
      ConditionExpression: 'attribute_not_exists(PK)',
    }),
  );
  return profile;
}

export async function getProfile(sub: string, id: string): Promise<Profile | null> {
  const result = await docClient().send(new GetCommand({ TableName: tableName(), Key: key(sub, id) }));
  return result.Item === undefined ? null : profileSchema.parse(result.Item);
}

/** A profile keeps its mode; one from before modes has no mode attribute and holds a Sandbox game, so takes only Sandbox saves. */
export async function saveProfile(sub: string, id: string, input: SaveProfileRequest): Promise<ProfileSummary | null | typeof MODE_LOCKED> {
  const { mode } = input.snapshot;
  const sameMode = mode === DEFAULT_GAME_MODE ? '(attribute_not_exists(#mode) OR #mode = :mode)' : '#mode = :mode';
  try {
    const result = await docClient().send(
      new UpdateCommand({
        TableName: tableName(),
        Key: key(sub, id),
        UpdateExpression:
          'SET #controls = :controls, #snapshot = :snapshot, #mode = :mode, #money = :money, #playSeconds = :playSeconds, #updatedAt = :now',
        ConditionExpression: `attribute_exists(PK) AND ${sameMode}`,
        ExpressionAttributeNames: {
          '#controls': 'controls',
          '#mode': 'mode',
          '#snapshot': 'snapshot',
          '#money': 'money',
          '#playSeconds': 'playSeconds',
          '#updatedAt': 'updatedAt',
        },
        ExpressionAttributeValues: {
          ':controls': input.controls,
          ':snapshot': input.snapshot,
          ':mode': mode,
          ':money': input.snapshot.money,
          ':playSeconds': input.snapshot.playSeconds,
          ':now': new Date().toISOString(),
        },
        ReturnValues: 'ALL_NEW',
        ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
      }),
    );
    return profileSummarySchema.parse(result.Attributes);
  } catch (err) {
    if (failedOnExisting(err)) return MODE_LOCKED;
    if (isConditionFailure(err)) return null;
    throw err;
  }
}

export async function updateProfile(sub: string, id: string, input: UpdateProfileRequest): Promise<ProfileSummary | null> {
  const assignments = ['updatedAt = :now'];
  const names: Record<string, string> = {};
  const values: Record<string, unknown> = { ':now': new Date().toISOString() };
  if (input.name !== undefined) {
    assignments.push('#name = :name');
    names['#name'] = 'name';
    values[':name'] = input.name;
  }
  if (input.autosave !== undefined) {
    assignments.push('autosave = :autosave');
    values[':autosave'] = input.autosave;
  }
  try {
    const result = await docClient().send(
      new UpdateCommand({
        TableName: tableName(),
        Key: key(sub, id),
        UpdateExpression: `SET ${assignments.join(', ')}`,
        ConditionExpression: 'attribute_exists(PK)',
        ...(Object.keys(names).length === 0 ? {} : { ExpressionAttributeNames: names }),
        ExpressionAttributeValues: values,
        ReturnValues: 'ALL_NEW',
      }),
    );
    return profileSummarySchema.parse(result.Attributes);
  } catch (err) {
    if (isConditionFailure(err)) return null;
    throw err;
  }
}

export async function deleteProfile(sub: string, id: string): Promise<boolean> {
  const result = await docClient().send(
    new DeleteCommand({ TableName: tableName(), Key: key(sub, id), ReturnValues: 'ALL_OLD' }),
  );
  return result.Attributes !== undefined;
}

const BATCH_WRITE_LIMIT = 25;
const BATCH_WRITE_ATTEMPTS = 5;

async function deleteKeys(keys: Record<string, unknown>[]): Promise<void> {
  let pending = keys.map((Key) => ({ DeleteRequest: { Key } }));
  for (let attempt = 0; pending.length > 0; attempt++) {
    if (attempt === BATCH_WRITE_ATTEMPTS) throw new Error(`${pending.length} items were left undeleted after ${attempt} attempts`);
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 100 * 2 ** attempt));
    const result = await docClient().send(new BatchWriteCommand({ RequestItems: { [tableName()]: pending } }));
    pending = (result.UnprocessedItems?.[tableName()] ?? []).flatMap((request) =>
      request.DeleteRequest?.Key === undefined ? [] : [{ DeleteRequest: { Key: request.DeleteRequest.Key } }],
    );
  }
}

/** Deletes every item in the player's partition, profiles and anything added there later. */
export async function deleteAllUserItems(sub: string): Promise<number> {
  let deleted = 0;
  let start: Record<string, unknown> | undefined;
  do {
    const result = await docClient().send(
      new QueryCommand({
        TableName: tableName(),
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': userPk(sub) },
        ProjectionExpression: 'PK, SK',
        ...(start === undefined ? {} : { ExclusiveStartKey: start }),
      }),
    );
    const keys = result.Items ?? [];
    for (let i = 0; i < keys.length; i += BATCH_WRITE_LIMIT) await deleteKeys(keys.slice(i, i + BATCH_WRITE_LIMIT));
    deleted += keys.length;
    start = result.LastEvaluatedKey;
  } while (start !== undefined);
  return deleted;
}
