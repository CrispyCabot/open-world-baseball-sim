import { Duration, RemovalPolicy, Tags } from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';
import { fileURLToPath } from 'node:url';
import { PROJECT_TAG } from '../tags.js';
import type { AccountPurgeConstructProps } from './AccountPurgeConstructProps.js';

export const ACCOUNT_PURGE_FUNCTION_NAME = `${PROJECT_TAG}-account-purge`;
export const ACCOUNT_PURGE_RESERVED_CONCURRENCY = 2;
export const ACCOUNT_PURGER_PARAMETER = `/core/account-deletion/purgers/${PROJECT_TAG}`;

/** The function the shared account-deletion Lambda calls to remove one user's data from this app. */
export class AccountPurgeConstruct extends Construct {
  readonly fn: NodejsFunction;

  constructor(scope: Construct, id: string, props: AccountPurgeConstructProps) {
    super(scope, id);
    Tags.of(this).add('component', 'account-deletion');

    this.fn = new NodejsFunction(this, 'Fn', {
      functionName: ACCOUNT_PURGE_FUNCTION_NAME,
      entry: fileURLToPath(new URL('../../../api/src/purge.ts', import.meta.url)),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: Duration.seconds(20),
      reservedConcurrentExecutions: ACCOUNT_PURGE_RESERVED_CONCURRENCY,
      logGroup: new logs.LogGroup(this, 'FnLogGroup', {
        logGroupName: `/aws/lambda/${ACCOUNT_PURGE_FUNCTION_NAME}`,
        retention: logs.RetentionDays.ONE_MONTH,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      bundling: { minify: true, sourceMap: true },
      environment: {
        TABLE_NAME: props.table.tableName,
        NODE_OPTIONS: '--enable-source-maps',
      },
    });
    props.table.grant(this.fn, 'dynamodb:Query', 'dynamodb:BatchWriteItem');

    new ssm.StringParameter(this, 'PurgerRegistration', {
      parameterName: ACCOUNT_PURGER_PARAMETER,
      stringValue: this.fn.functionName,
      description: 'Purge Lambda the shared account-deletion Lambda calls for open-world-baseball-sim',
    });
  }
}
