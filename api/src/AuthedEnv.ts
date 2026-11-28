import type { AuthedUser } from './AuthedUser.js';

export interface AuthedEnv {
  Variables: { user: AuthedUser };
}
