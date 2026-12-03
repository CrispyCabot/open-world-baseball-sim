const LAST_PROFILE_KEY = 'owbs:last-profile';

export function rememberProfile(id: string | null) {
  try {
    if (id) localStorage.setItem(LAST_PROFILE_KEY, id);
    else localStorage.removeItem(LAST_PROFILE_KEY);
  } catch {
    return;
  }
}

export function lastProfile(): string | null {
  try {
    return localStorage.getItem(LAST_PROFILE_KEY);
  } catch {
    return null;
  }
}
