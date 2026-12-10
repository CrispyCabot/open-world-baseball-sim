import type { McpConfig } from './McpConfig.js';

export class McpNotConfiguredError extends Error {}

function stripSlash(url: string): string {
  return url.endsWith('/') ? url.slice(0, -1) : url;
}

export function mcpConfig(): McpConfig {
  const values = {
    API_ORIGIN: process.env.API_ORIGIN ?? '',
    COGNITO_DOMAIN: process.env.COGNITO_DOMAIN ?? '',
    MCP_CLIENT_ID: process.env.MCP_CLIENT_ID ?? '',
  };
  const missing = Object.entries(values)
    .filter(([, value]) => value === '')
    .map(([name]) => name);
  if (missing.length > 0) {
    throw new McpNotConfiguredError(`MCP connector is not configured: missing ${missing.join(', ')}`);
  }
  return {
    apiOrigin: stripSlash(values.API_ORIGIN),
    cognitoDomain: stripSlash(values.COGNITO_DOMAIN),
    clientId: values.MCP_CLIENT_ID,
  };
}

export const mcpCallbackUrl = (config: McpConfig) => `${config.apiOrigin}/oauth/callback`;

export const mcpResourceUrl = (config: McpConfig) => `${config.apiOrigin}/mcp`;

export const protectedResourceMetadataUrl = (config: McpConfig) =>
  `${config.apiOrigin}/.well-known/oauth-protected-resource`;
