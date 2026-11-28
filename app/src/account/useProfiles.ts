import type { ProfileSummary } from '@owbs/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ProfilesClient } from '../api/ProfilesClient.js';
import type { Account } from './Account.js';
import type { Profiles } from './Profiles.js';

function upsert(list: ProfileSummary[], summary: ProfileSummary): ProfileSummary[] {
  return [summary, ...list.filter((profile) => profile.id !== summary.id)];
}

/** The signed-in player's saves, kept newest first and refreshed whenever they sign in. */
export function useProfiles(account: Account): Profiles {
  const client = useMemo(() => new ProfilesClient(account), [account]);
  const [list, setList] = useState<ProfileSummary[]>([]);
  const [error, setError] = useState('');
  const signedIn = account.status === 'signed-in';

  const guard = useCallback(async <T,>(work: () => Promise<T>): Promise<T> => {
    try {
      const result = await work();
      setError('');
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong with your saves.');
      throw err;
    }
  }, []);

  const refresh = useCallback(
    () =>
      guard(async () => {
        const profiles = await client.list();
        setList(profiles);
        return profiles;
      }),
    [client, guard],
  );

  useEffect(() => {
    if (signedIn) refresh().catch(() => undefined);
    else setList([]);
  }, [signedIn, refresh]);

  return useMemo<Profiles>(
    () => ({
      list,
      error,
      refresh,
      create: (name, data) =>
        guard(async () => {
          const summary = await client.create({ name, ...data });
          setList((current) => upsert(current, summary));
          return summary;
        }),
      save: (id, data, keepalive) =>
        guard(async () => {
          const summary = await client.save(id, data, keepalive);
          setList((current) => upsert(current, summary));
          return summary;
        }),
      load: (id) => guard(() => client.get(id)),
      update: (id, patch) =>
        guard(async () => {
          const summary = await client.update(id, patch);
          setList((current) => upsert(current, summary));
          return summary;
        }),
      remove: (id) =>
        guard(async () => {
          await client.remove(id);
          setList((current) => current.filter((profile) => profile.id !== id));
        }),
    }),
    [list, error, refresh, guard, client],
  );
}
