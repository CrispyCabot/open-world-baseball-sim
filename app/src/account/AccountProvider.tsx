import { CognitoAuthProvider, useCognitoAuth } from '@chrisbridewell/auth';
import { useMemo, useRef } from 'react';
import { getConfig } from '../config/getConfig.js';
import type { Account } from './Account.js';
import { AccountContext, NO_ACCOUNT } from './AccountContext.js';
import type { AccountProviderProps } from './AccountProviderProps.js';

const config = getConfig();

function CognitoAccount({ children, apiUrl }: AccountProviderProps & { apiUrl: string }) {
  const { status, session, signOut } = useCognitoAuth();
  const token = useRef<string | null>(null);
  token.current = session?.accessToken ?? null;
  const account = useMemo<Account>(
    () => ({ available: true, status, email: session?.email ?? null, apiUrl, accessToken: () => token.current, signOut }),
    [status, session?.email, apiUrl, signOut],
  );
  return <AccountContext.Provider value={account}>{children}</AccountContext.Provider>;
}

export function AccountProvider({ children }: AccountProviderProps) {
  if (!config) return <AccountContext.Provider value={NO_ACCOUNT}>{children}</AccountContext.Provider>;
  return (
    <CognitoAuthProvider config={{ userPoolId: config.userPoolId, userPoolClientId: config.userPoolClientId }}>
      <CognitoAccount apiUrl={config.apiUrl}>{children}</CognitoAccount>
    </CognitoAuthProvider>
  );
}
