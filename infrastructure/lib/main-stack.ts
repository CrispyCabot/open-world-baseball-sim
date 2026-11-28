import { CfnOutput, Fn, Stack, Tags } from 'aws-cdk-lib';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as targets from 'aws-cdk-lib/aws-route53-targets';
import type { Construct } from 'constructs';
import type { MainStackProps } from './MainStackProps.js';
import { WebConstruct } from './constructs/web.js';
import { applyStandardTags } from './tags.js';

export const DOMAIN_NAME = 'open-world-baseball-sim.chrisbridewell.dev';

export class MainStack extends Stack {
  constructor(scope: Construct, id: string, props: MainStackProps) {
    super(scope, id, props);
    applyStandardTags(this);

    const zone = new route53.PublicHostedZone(this, 'Zone', { zoneName: DOMAIN_NAME });
    Tags.of(zone).add('component', 'dns');

    const certificate = props.useCustomDomain
      ? new acm.Certificate(this, 'Certificate', {
          domainName: DOMAIN_NAME,
          validation: acm.CertificateValidation.fromDns(zone),
        })
      : undefined;
    if (certificate !== undefined) Tags.of(certificate).add('component', 'dns');

    const web = new WebConstruct(this, 'Web', certificate === undefined ? {} : { domainName: DOMAIN_NAME, certificate });
    const distributionUrl = `https://${web.distribution.distributionDomainName}`;

    if (certificate !== undefined) {
      const toDistribution = route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(web.distribution));
      new route53.ARecord(this, 'AppAlias', { zone, target: toDistribution });
      new route53.AaaaRecord(this, 'AppAliasV6', { zone, target: toDistribution });
    }

    new CfnOutput(this, 'WebUrl', { value: props.useCustomDomain ? `https://${DOMAIN_NAME}` : distributionUrl });
    new CfnOutput(this, 'DistributionUrl', { value: distributionUrl });
    new CfnOutput(this, 'WebBucketName', { value: web.webBucket.bucketName });
    new CfnOutput(this, 'DistributionId', { value: web.distribution.distributionId });
    new CfnOutput(this, 'ZoneNameServers', {
      description: 'Add these as NS records for host "open-world-baseball-sim" at the registrar',
      value: Fn.join(', ', zone.hostedZoneNameServers ?? []),
    });
    new CfnOutput(this, 'CustomDomainEnabled', { value: String(props.useCustomDomain) });
  }
}
