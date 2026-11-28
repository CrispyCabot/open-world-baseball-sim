import type { Profile, ProfileSummary, SaveProfileRequest, UpdateProfileRequest } from '@owbs/shared';

export interface Profiles {
  list: ProfileSummary[];
  error: string;
  refresh: () => Promise<ProfileSummary[]>;
  create: (name: string, data: SaveProfileRequest) => Promise<ProfileSummary>;
  save: (id: string, data: SaveProfileRequest, keepalive?: boolean) => Promise<ProfileSummary>;
  load: (id: string) => Promise<Profile>;
  update: (id: string, patch: UpdateProfileRequest) => Promise<ProfileSummary>;
  remove: (id: string) => Promise<void>;
}
