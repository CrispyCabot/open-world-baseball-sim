import type { AppConfig } from './AppConfig.js';

/** Null when the build has no API or sign-in settings, which turns accounts and saving off. */
export function getConfig(): AppConfig | null {
  const apiUrl = import.meta.env.VITE_API_URL as string | undefined;
  const userPoolId = import.meta.env.VITE_USER_POOL_ID as string | undefined;
  const userPoolClientId = import.meta.env.VITE_USER_POOL_CLIENT_ID as string | undefined;
  if (!apiUrl || !userPoolId || !userPoolClientId) return null;
  return { apiUrl: apiUrl.replace(/\/$/, ''), userPoolId, userPoolClientId };
}
