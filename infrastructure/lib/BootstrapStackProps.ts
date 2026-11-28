import type { StackProps } from 'aws-cdk-lib';

export interface BootstrapStackProps extends StackProps {
  readonly githubOwner: string;
  readonly githubRepo: string;
  readonly githubOwnerId: string;
  readonly githubRepoId: string;
}
