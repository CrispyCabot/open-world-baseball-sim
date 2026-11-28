import type * as acm from 'aws-cdk-lib/aws-certificatemanager';

export interface WebConstructProps {
  readonly domainName?: string;
  readonly certificate?: acm.ICertificate;
}
