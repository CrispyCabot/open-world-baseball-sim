import { DeleteAccountPage } from '@chrisbridewell/auth';
import '@chrisbridewell/auth/styles.css';
import '../App.css';
import { deleteAccount } from '../api/deleteAccount.js';
import { AccountDataSummary } from './AccountDataSummary.js';
import { useAccount } from './AccountContext.js';
import { rememberProfile } from './lastProfile.js';

/** The public /delete-account page, reachable signed out from the web and the store listing. */
export function DeleteAccountScreen() {
  const account = useAccount();
  const home = (
    <a className="menu__link" href="/">
      Back to the game
    </a>
  );

  if (!account.available) {
    return (
      <div className="delete-account">
        <div className="game__card">
          <h1>Delete your account</h1>
          <p>Accounts aren't set up on this copy of the game.</p>
          {home}
        </div>
      </div>
    );
  }

  return (
    <div className="delete-account">
      <DeleteAccountPage
        appName="Open World Baseball Sim"
        appDataSummary={<AccountDataSummary />}
        footer={home}
        onDelete={async (auth) => {
          rememberProfile(null);
          await deleteAccount(account.apiUrl, auth.accessToken);
        }}
      />
    </div>
  );
}
