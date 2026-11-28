import { CfnOutput, Stack, Tags } from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import type { Construct } from 'constructs';
import type { BootstrapStackProps } from './BootstrapStackProps.js';
import { applyStandardTags } from './tags.js';

// Deployed once by hand. The account's GitHub OIDC provider already exists, so it is referenced, not created.
export class BootstrapStack extends Stack {
  constructor(scope: Construct, id: string, props: BootstrapStackProps) {
    super(scope, id, props);
    applyStandardTags(this);
    Tags.of(this).add('component', 'ci-cd');

    const providerArn = `arn:aws:iam::${this.account}:oidc-provider/token.actions.githubusercontent.com`;
    const { githubOwner, githubOwnerId, githubRepo, githubRepoId } = props;

    const role = new iam.Role(this, 'DeployRole', {
      roleName: 'OpenWorldBaseballSimGithubDeploy',
      assumedBy: new iam.WebIdentityPrincipal(providerArn, {
        StringEquals: { 'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com' },
        StringLike: {
          'token.actions.githubusercontent.com:sub': [
            `repo:${githubOwner}/${githubRepo}:*`,
            `repo:${githubOwner}@${githubOwnerId}/${githubRepo}@${githubRepoId}:*`,
          ],
        },
      }),
      managedPolicies: [iam.ManagedPolicy.fromAwsManagedPolicyName('AdministratorAccess')],
    });

    new CfnOutput(this, 'DeployRoleArn', { value: role.roleArn });
  }
}
