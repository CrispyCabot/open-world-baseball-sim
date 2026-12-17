import { ConsentBanner, startGoogleAnalytics } from '@chrisbridewell/analytics';

const measurementId: string | undefined = import.meta.env.VITE_GA_MEASUREMENT_ID;
if (measurementId) startGoogleAnalytics(measurementId);

export const analyticsBuiltIn = Boolean(measurementId);

export const SCREENS = ['/home', '/playing', '/paused', '/managing', '/store', '/map', '/concession', '/scout'] as const;

export function ConsentPrompt() {
  return analyticsBuiltIn ? (
    <ConsentBanner appName="Open World Baseball Sim" privacyUrl="https://chrisbridewell.dev/privacy#analytics" />
  ) : null;
}
