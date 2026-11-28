import { createContext, useContext } from 'react';
import type { Account } from './Account.js';

export const NO_ACCOUNT: Account = {
  available: false,
  status: 'signed-out',
  email: null,
  apiUrl: '',
  accessToken: () => null,
  signOut: async () => {},
};

export const AccountContext = createContext<Account>(NO_ACCOUNT);

export function useAccount(): Account {
  return useContext(AccountContext);
}
