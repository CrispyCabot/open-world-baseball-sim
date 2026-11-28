import type { AuthStatus } from '@chrisbridewell/auth';

export interface Account {
  available: boolean;
  status: AuthStatus;
  email: string | null;
  apiUrl: string;
  accessToken: () => string | null;
  signOut: () => Promise<void>;
}
