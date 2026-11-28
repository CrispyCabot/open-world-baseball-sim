import type * as acm from 'aws-cdk-lib/aws-certificatemanager';
import type * as dynamodb from 'aws-cdk-lib/aws-dynamodb';

export interface ApiConstructProps {
  readonly table: dynamodb.TableV2;
  readonly userPoolId: string;
  readonly userPoolClientId: string;
  readonly claudeConnectorClientId: string;
  readonly cognitoHostedDomainUrl: string;
  readonly webOrigins: string[];
  readonly domainName?: string;
  readonly certificate?: acm.ICertificate;
}
