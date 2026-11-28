import type { StackProps } from 'aws-cdk-lib';

export interface MainStackProps extends StackProps {
  // Leave false until the zone's NS records are delegated at the registrar, or the certificate can never validate.
  readonly useCustomDomain: boolean;
}
