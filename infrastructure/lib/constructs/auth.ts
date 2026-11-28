import { Duration, Tags } from 'aws-cdk-lib';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';
import type { AuthConstructProps } from './AuthConstructProps.js';

// The pool belongs to the shared core infrastructure; this app only adds its own client.
export class AuthConstruct extends Construct {
  readonly userPoolId: string;
  readonly client: cognito.UserPoolClient;

  constructor(scope: Construct, id: string, props: AuthConstructProps) {
    super(scope, id);
    Tags.of(this).add('component', 'auth');

    this.userPoolId = ssm.StringParameter.valueForStringParameter(this, '/core/auth/user-pool-id');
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
  }
}
