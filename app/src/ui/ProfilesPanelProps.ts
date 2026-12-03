import type { AuthSession } from '@chrisbridewell/auth';
import type { GameMode } from '@owbs/shared';
import type { Account } from '../account/Account.js';
import type { Profiles } from '../account/Profiles.js';

export interface ProfilesPanelProps {
  account: Account;
  profiles: Profiles;
  activeId: string | null;
  /** The mode of the game being played; only a profile of the same mode can be saved over. */
  mode: GameMode;
  /** True after Save when no profile is in use yet, so each profile offers to be saved over. */
  choosing: boolean;
  busy: boolean;
  onLoad: (id: string) => void;
  onSaveOver: (id: string) => void;
  onSaveNew: (name: string) => void;
  onSignIn: () => void;
  onDeleteAccount: (session: AuthSession) => Promise<void>;
}
