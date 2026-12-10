import { AgentConnectPanel } from '@chrisbridewell/agent-connect';
import { DeleteAccountPanel } from '@chrisbridewell/auth';
import { formatMoney, gameModeRules, MAX_PROFILES } from '@owbs/shared';
import { useState } from 'react';
import { AccountDataSummary } from '../account/AccountDataSummary.js';
import { getConfig } from '../config/getConfig.js';
import type { ProfilesPanelProps } from './ProfilesPanelProps.js';

function playTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes} min played` : `${Math.floor(minutes / 60)} h ${minutes % 60} min played`;
}

export function ProfilesPanel({ account, profiles, activeId, mode, choosing, busy, onLoad, onSaveOver, onSaveNew, onSignIn, onDeleteAccount }: ProfilesPanelProps) {
  const [name, setName] = useState('');
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const apiUrl = getConfig()?.apiUrl;

  if (!account.available) return <p className="menu__hint">Saving isn't set up on this copy of the game.</p>;
  if (account.status !== 'signed-in') {
    return (
      <div className="menu__stack">
        <p className="menu__hint">Sign in to keep several saves, with autosave, and pick up on any device. You can play without an account, but the game starts over on every refresh.</p>
        <button type="button" className="menu__button menu__button--primary" onClick={onSignIn} disabled={account.status === 'loading'}>
          Sign in or create an account
        </button>
      </div>
    );
  }

  const full = profiles.list.length >= MAX_PROFILES;
  const rename = async () => {
    if (!renaming || !renaming.name.trim()) return;
    await profiles.update(renaming.id, { name: renaming.name.trim() }).catch(() => undefined);
    setRenaming(null);
  };

  return (
    <div className="menu__stack">
      <div className="menu__row">
        <span className="menu__hint">Signed in as {account.email ?? 'you'}</span>
        <button type="button" className="menu__link" onClick={() => void account.signOut()}>
          Sign out
        </button>
      </div>
      {choosing && <p className="menu__notice">Pick a {gameModeRules(mode).name} profile to save over, or save as a new one.</p>}
      {!activeId && !choosing && <p className="menu__hint">This game isn't saved to a profile yet. Save puts it in one.</p>}
      {profiles.error && <p className="menu__error">{profiles.error}</p>}
      <ul className="menu__profiles">
        {profiles.list.map((profile) => (
          <li key={profile.id} className={`menu__profile${profile.id === activeId ? ' menu__profile--active' : ''}`}>
            {renaming?.id === profile.id ? (
              <form
                className="menu__row"
                onSubmit={(event) => {
                  event.preventDefault();
                  void rename();
                }}
              >
                <input className="menu__input" value={renaming.name} maxLength={40} autoFocus onChange={(event) => setRenaming({ id: profile.id, name: event.target.value })} />
                <button type="submit" className="menu__button">
                  Rename
                </button>
                <button type="button" className="menu__link" onClick={() => setRenaming(null)}>
                  Cancel
                </button>
              </form>
            ) : (
              <div className="menu__profile-head">
                <strong>{profile.name}</strong>
                <span>
                  {gameModeRules(profile.mode).name}, {formatMoney(profile.money)}, {playTime(profile.playSeconds)}
                  {profile.id === activeId ? ', playing now' : ''}
                </span>
              </div>
            )}
            <div className="menu__row menu__row--wrap">
              {choosing ? (
                profile.mode === mode ? (
                  <button type="button" className="menu__button menu__button--primary" disabled={busy} onClick={() => onSaveOver(profile.id)}>
                    Save over this
                  </button>
                ) : (
                  <span className="menu__hint">Holds a {gameModeRules(profile.mode).name} game</span>
                )
              ) : (
                profile.id !== activeId && (
                  <button type="button" className="menu__button" disabled={busy} onClick={() => onLoad(profile.id)}>
                    Switch to this
                  </button>
                )
              )}
              <label className="menu__check">
                <input
                  type="checkbox"
                  checked={profile.autosave}
                  onChange={(event) => void profiles.update(profile.id, { autosave: event.target.checked }).catch(() => undefined)}
                />
                Autosave
              </label>
              <button type="button" className="menu__link" onClick={() => setRenaming({ id: profile.id, name: profile.name })}>
                Rename
              </button>
              {confirmDelete === profile.id ? (
                <>
                  <button type="button" className="menu__link menu__link--danger" onClick={() => void profiles.remove(profile.id).catch(() => undefined).finally(() => setConfirmDelete(null))}>
                    Delete for good
                  </button>
                  <button type="button" className="menu__link" onClick={() => setConfirmDelete(null)}>
                    Keep
                  </button>
                </>
              ) : (
                profile.id !== activeId && (
                  <button type="button" className="menu__link" onClick={() => setConfirmDelete(profile.id)}>
                    Delete
                  </button>
                )
              )}
            </div>
          </li>
        ))}
      </ul>
      <form
        className="menu__row"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) onSaveNew(name.trim());
          setName('');
        }}
      >
        <input className="menu__input" placeholder="New profile name" value={name} maxLength={40} disabled={full} onChange={(event) => setName(event.target.value)} />
        <button type="submit" className="menu__button" disabled={busy || full || !name.trim()}>
          Save as new
        </button>
      </form>
      {full && <p className="menu__hint">You have {MAX_PROFILES} profiles, the most there can be. Delete one to make another.</p>}
      {!activeId && !choosing && profiles.list.length > 0 && <p className="menu__hint">Switching loads that profile in place of this game, which isn't saved.</p>}
      {apiUrl !== undefined && (
        <div className="menu__agents">
          <AgentConnectPanel appName="Open World Baseball Sim" serverUrl={`${apiUrl}/mcp`} />
        </div>
      )}
      <section className="menu__danger" aria-label="Delete account">
        <DeleteAccountPanel appName="Open World Baseball Sim" appDataSummary={<AccountDataSummary />} onDelete={onDeleteAccount} />
      </section>
    </div>
  );
}
