import {
  profileSchema,
  profileSummarySchema,
  type CreateProfileRequest,
  type Profile,
  type ProfileSummary,
  type SaveProfileRequest,
  type UpdateProfileRequest,
} from '@owbs/shared';
import type { Account } from '../account/Account.js';

/** Talks to the profiles API as the signed-in player. */
export class ProfilesClient {
  constructor(private readonly account: Account) {}

  async list(): Promise<ProfileSummary[]> {
    const body = (await this.call('GET', '/profiles')) as { profiles: unknown[] };
    return body.profiles.map((profile) => profileSummarySchema.parse(profile));
  }

  async get(id: string): Promise<Profile> {
    return profileSchema.parse(await this.call('GET', `/profiles/${encodeURIComponent(id)}`));
  }

  async create(input: CreateProfileRequest): Promise<ProfileSummary> {
    return profileSummarySchema.parse(await this.call('POST', '/profiles', input));
  }

  /** keepalive lets a save started as the page closes finish after it is gone. */
  async save(id: string, input: SaveProfileRequest, keepalive = false): Promise<ProfileSummary> {
    return profileSummarySchema.parse(await this.call('PUT', `/profiles/${encodeURIComponent(id)}/save`, input, keepalive));
  }

  async update(id: string, input: UpdateProfileRequest): Promise<ProfileSummary> {
    return profileSummarySchema.parse(await this.call('PATCH', `/profiles/${encodeURIComponent(id)}`, input));
  }

  async remove(id: string): Promise<void> {
    await this.call('DELETE', `/profiles/${encodeURIComponent(id)}`);
  }

  private async call(method: string, path: string, body?: unknown, keepalive = false): Promise<unknown> {
    const token = this.account.accessToken();
    if (!token) throw new Error('Sign in to use saves.');
    const response = await fetch(`${this.account.apiUrl}${path}`, {
      method,
      keepalive,
      headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (response.status === 204) return null;
    const json = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
    if (!response.ok) {
      console.error(`[profiles] ${method} ${path} failed with ${response.status}`, json);
      throw new Error(json?.error?.message ?? `The save server answered ${response.status}.`);
    }
    return json;
  }
}
