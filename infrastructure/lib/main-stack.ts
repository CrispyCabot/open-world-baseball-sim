import { CfnOutput, Fn, Stack, Tags } from 'aws-cdk-lib';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as targets from 'aws-cdk-lib/aws-route53-targets';
import type { Construct } from 'constructs';
import type { MainStackProps } from './MainStackProps.js';
import { AccountPurgeConstruct } from './constructs/accountPurge.js';
import { ApiConstruct } from './constructs/api.js';
import { AuthConstruct } from './constructs/auth.js';
import { DataConstruct } from './constructs/data.js';
import { WebConstruct } from './constructs/web.js';
import { applyStandardTags } from './tags.js';

export const DOMAIN_NAME = 'open-world-baseball-sim.chrisbridewell.dev';
export const API_DOMAIN_NAME = `api.${DOMAIN_NAME}`;

export class MainStack extends Stack {
  constructor(scope: Construct, id: string, props: MainStackProps) {
    super(scope, id, props);
    applyStandardTags(this);

    const data = new DataConstruct(this, 'Data');
    new AccountPurgeConstruct(this, 'AccountPurge', { table: data.table });

    const zone = new route53.PublicHostedZone(this, 'Zone', { zoneName: DOMAIN_NAME });
    Tags.of(zone).add('component', 'dns');

    const certificate = props.useCustomDomain
      ? new acm.Certificate(this, 'Certificate', {
          domainName: DOMAIN_NAME,
          subjectAlternativeNames: [API_DOMAIN_NAME],
          validation: acm.CertificateValidation.fromDns(zone),
        })
      : undefined;
    if (certificate !== undefined) Tags.of(certificate).add('component', 'dns');

    const web = new WebConstruct(this, 'Web', certificate === undefined ? {} : { domainName: DOMAIN_NAME, certificate });
    const distributionUrl = `https://${web.distribution.distributionDomainName}`;
    const webUrl = props.useCustomDomain ? `https://${DOMAIN_NAME}` : distributionUrl;
    const webOrigins = [...new Set([webUrl, distributionUrl])];

    const auth = new AuthConstruct(this, 'Auth', {
      webOrigins: [...webOrigins, 'http://localhost:5173'],
      mcpCallbackUrl: `https://${API_DOMAIN_NAME}/oauth/callback`,
    });

    const api = new ApiConstruct(this, 'Api', {
      table: data.table,
      userPoolId: auth.userPoolId,
      userPoolClientId: auth.client.userPoolClientId,
      claudeConnectorClientId: auth.claudeConnectorClient.userPoolClientId,
      cognitoHostedDomainUrl: auth.hostedDomainUrl,
      webOrigins,
      ...(certificate === undefined ? {} : { domainName: API_DOMAIN_NAME, certificate }),
    });
    const apiUrl = api.url;

    if (certificate !== undefined) {
      const toDistribution = route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(web.distribution));
      new route53.ARecord(this, 'AppAlias', { zone, target: toDistribution });
      new route53.AaaaRecord(this, 'AppAliasV6', { zone, target: toDistribution });
    }
    if (api.domain !== undefined) {
      new route53.ARecord(this, 'ApiAlias', {
        zone,
        recordName: 'api',
        target: route53.RecordTarget.fromAlias(
          new targets.ApiGatewayv2DomainProperties(api.domain.regionalDomainName, api.domain.regionalHostedZoneId),
        ),
      });
    }

    new CfnOutput(this, 'ApiUrl', { value: apiUrl });
    new CfnOutput(this, 'WebUrl', { value: webUrl });
    new CfnOutput(this, 'DistributionUrl', { value: distributionUrl });
    new CfnOutput(this, 'UserPoolId', { value: auth.userPoolId });
    new CfnOutput(this, 'UserPoolClientId', { value: auth.client.userPoolClientId });
    new CfnOutput(this, 'ClaudeConnectorClientId', { value: auth.claudeConnectorClient.userPoolClientId });
    new CfnOutput(this, 'McpConnectorUrl', { value: `${apiUrl}/mcp` });
    new CfnOutput(this, 'CognitoDomain', { value: auth.hostedDomainUrl });
    new CfnOutput(this, 'TableName', { value: data.table.tableName });
    new CfnOutput(this, 'WebBucketName', { value: web.webBucket.bucketName });
    new CfnOutput(this, 'DistributionId', { value: web.distribution.distributionId });
    new CfnOutput(this, 'ZoneNameServers', {
      description: 'Add these as NS records for host "open-world-baseball-sim" at the registrar',
      value: Fn.join(', ', zone.hostedZoneNameServers ?? []),
    });
    new CfnOutput(this, 'CustomDomainEnabled', { value: String(props.useCustomDomain) });
  }
}
