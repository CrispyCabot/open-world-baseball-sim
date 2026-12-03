import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AccountProvider } from './account/AccountProvider.js';
import { DeleteAccountScreen } from './account/DeleteAccountScreen.js';
import { App } from './App.js';

const root = document.getElementById('root');
if (!root) throw new Error('#root not found');

const params = new URLSearchParams(window.location.search);
const deletingAccount = window.location.pathname.replace(/\/+$/, '') === '/delete-account';
if (params.get('capture') === 'overview') {
  void import('./game/overview/runCapture.js').then(({ runCapture }) => runCapture(root, params));
} else {
  createRoot(root).render(
    <StrictMode>
      <AccountProvider>{deletingAccount ? <DeleteAccountScreen /> : <App />}</AccountProvider>
    </StrictMode>,
  );
}
