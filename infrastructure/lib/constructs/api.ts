import { ArnFormat, Duration, RemovalPolicy, Stack, Tags } from 'aws-cdk-lib';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';
import { fileURLToPath } from 'node:url';
import type { ApiConstructProps } from './ApiConstructProps.js';

export const API_FUNCTION_NAME = 'open-world-baseball-sim-api';
export const API_RATE_LIMIT = 10;
export const API_BURST_LIMIT = 20;
export const API_RESERVED_CONCURRENCY = 3;
/** Owned by chrisbridewell-infrastructure; deletes the user from every app and then from Cognito. */
export const ACCOUNT_DELETION_FUNCTION_NAME = 'account-deletion';

export class ApiConstruct extends Construct {
  readonly httpApi: apigwv2.HttpApi;
  readonly fn: NodejsFunction;
  readonly domain: apigwv2.DomainName | undefined;
  readonly url: string;

  constructor(scope: Construct, id: string, props: ApiConstructProps) {
    super(scope, id);
    Tags.of(this).add('component', 'api');

    this.fn = new NodejsFunction(this, 'Fn', {
      functionName: API_FUNCTION_NAME,
      entry: fileURLToPath(new URL('../../../api/src/lambda.ts', import.meta.url)),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.seconds(29),
      reservedConcurrentExecutions: API_RESERVED_CONCURRENCY,
      logGroup: new logs.LogGroup(this, 'FnLogGroup', {
        logGroupName: `/aws/lambda/${API_FUNCTION_NAME}`,
        retention: logs.RetentionDays.ONE_MONTH,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      bundling: { minify: true, sourceMap: true },
      environment: {
        TABLE_NAME: props.table.tableName,
        USER_POOL_ID: props.userPoolId,
        USER_POOL_CLIENT_ID: props.userPoolClientId,
        MCP_CLIENT_ID: props.claudeConnectorClientId,
        COGNITO_DOMAIN: props.cognitoHostedDomainUrl,
        WEB_ORIGINS: props.webOrigins.join(','),
        ACCOUNT_DELETION_FUNCTION: ACCOUNT_DELETION_FUNCTION_NAME,
        NODE_OPTIONS: '--enable-source-maps',
      },
    });
    props.table.grantReadWriteData(this.fn);
    this.fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['lambda:InvokeFunction'],
        resources: [
          Stack.of(this).formatArn({
            service: 'lambda',
            resource: 'function',
            resourceName: ACCOUNT_DELETION_FUNCTION_NAME,
            arnFormat: ArnFormat.COLON_RESOURCE_NAME,
          }),
        ],
      }),
    );

    if (props.domainName !== undefined && props.certificate !== undefined) {
      this.domain = new apigwv2.DomainName(this, 'DomainName', {
        domainName: props.domainName,
        certificate: props.certificate,
      });
    }

    this.httpApi = new apigwv2.HttpApi(this, 'HttpApi', {
      apiName: 'open-world-baseball-sim-api',
      ...(this.domain === undefined ? {} : { defaultDomainMapping: { domainName: this.domain } }),
      defaultIntegration: new HttpLambdaIntegration('DefaultIntegration', this.fn),
    });
    const stage = this.httpApi.defaultStage?.node.defaultChild as apigwv2.CfnStage;
    stage.defaultRouteSettings = { throttlingRateLimit: API_RATE_LIMIT, throttlingBurstLimit: API_BURST_LIMIT };

    this.url = this.domain === undefined ? this.httpApi.apiEndpoint : `https://${props.domainName}`;
    // The Claude connector's OAuth metadata and MCP resource URL are built from this origin.
    this.fn.addEnvironment('API_ORIGIN', this.url);
  }
}
