#!/usr/bin/env node
import { App } from 'aws-cdk-lib';
import { BootstrapStack } from '../lib/bootstrap-stack.js';
import { MainStack } from '../lib/main-stack.js';

const app = new App();
const env = {
  ...(process.env.CDK_DEFAULT_ACCOUNT ? { account: process.env.CDK_DEFAULT_ACCOUNT } : {}),
  region: process.env.CDK_DEFAULT_REGION ?? 'us-east-1',
};

new MainStack(app, 'OpenWorldBaseballSim', {
  stackName: 'OpenWorldBaseballSim',
  env,
  useCustomDomain: false,
});

new BootstrapStack(app, 'OpenWorldBaseballSimBootstrap', {
  stackName: 'OpenWorldBaseballSimBootstrap',
  env,
  githubOwner: 'CrispyCabot',
  githubRepo: 'open-world-baseball-sim',
  githubOwnerId: '18431358',
  githubRepoId: '1475973891',
});
