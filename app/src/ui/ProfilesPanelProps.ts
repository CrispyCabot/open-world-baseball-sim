import type { Account } from '../account/Account.js';
import type { Profiles } from '../account/Profiles.js';

export interface ProfilesPanelProps {
  account: Account;
  profiles: Profiles;
  activeId: string | null;
  /** True after Save when no profile is in use yet, so each profile offers to be saved over. */
  choosing: boolean;
  busy: boolean;
  onLoad: (id: string) => void;
  onSaveOver: (id: string) => void;
  onSaveNew: (name: string) => void;
  onSignIn: () => void;
}
