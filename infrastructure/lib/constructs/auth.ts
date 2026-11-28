import { Duration, Stack, Tags } from 'aws-cdk-lib';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';
import type { AuthConstructProps } from './AuthConstructProps.js';

const CLAUDE_CALLBACK_URLS = ['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback'];

// The pool belongs to the shared core infrastructure; this app only adds its own clients.
export class AuthConstruct extends Construct {
  readonly userPoolId: string;
  readonly client: cognito.UserPoolClient;
  readonly claudeConnectorClient: cognito.UserPoolClient;
  readonly hostedDomainUrl: string;

  constructor(scope: Construct, id: string, props: AuthConstructProps) {
    super(scope, id);
    Tags.of(this).add('component', 'auth');

    this.userPoolId = ssm.StringParameter.valueForStringParameter(this, '/core/auth/user-pool-id');
    const hostedDomain = ssm.StringParameter.valueForStringParameter(this, '/core/auth/hosted-domain');
    this.hostedDomainUrl = `https://${hostedDomain}.auth.${Stack.of(this).region}.amazoncognito.com`;
    const pool = cognito.UserPool.fromUserPoolId(this, 'ImportedPool', this.userPoolId);

    this.client = pool.addClient('WebClient', {
      userPoolClientName: 'open-world-baseball-sim-web',
      generateSecret: false,
      authFlows: { userSrp: true },
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [cognito.OAuthScope.OPENID, cognito.OAuthScope.EMAIL, cognito.OAuthScope.PROFILE],
        callbackUrls: props.webOrigins.map((o) => `${o}/callback`),
        logoutUrls: props.webOrigins,
      },
      preventUserExistenceErrors: true,
      refreshTokenValidity: Duration.days(365),
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
    });

    // Public and PKCE-only: the API's OAuth proxy hands this one client to every Claude registration.
    this.claudeConnectorClient = pool.addClient('ClaudeConnectorClient', {
      userPoolClientName: 'open-world-baseball-sim-claude-connector',
      generateSecret: false,
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [cognito.OAuthScope.OPENID, cognito.OAuthScope.EMAIL, cognito.OAuthScope.PROFILE],
        callbackUrls: CLAUDE_CALLBACK_URLS,
      },
      preventUserExistenceErrors: true,
      refreshTokenValidity: Duration.days(90),
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
    });
  }
}
