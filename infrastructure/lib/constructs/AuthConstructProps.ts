export interface AuthConstructProps {
  readonly webOrigins: string[];
  /** The API's /oauth/callback, where Cognito returns AI assistant sign-ins. */
  readonly mcpCallbackUrl: string;
}
