import { RemovalPolicy, Tags } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';

export const PROFILES_TABLE_NAME = 'OpenWorldBaseballSimProfiles';
export const PROFILES_TABLE_MAX_READ_REQUEST_UNITS = 1000;
export const PROFILES_TABLE_MAX_WRITE_REQUEST_UNITS = 500;

export class DataConstruct extends Construct {
  readonly table: dynamodb.TableV2;

  constructor(scope: Construct, id: string) {
    super(scope, id);
    Tags.of(this).add('component', 'data');

    this.table = new dynamodb.TableV2(this, 'ProfilesTable', {
      tableName: PROFILES_TABLE_NAME,
      partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand({
        maxReadRequestUnits: PROFILES_TABLE_MAX_READ_REQUEST_UNITS,
        maxWriteRequestUnits: PROFILES_TABLE_MAX_WRITE_REQUEST_UNITS,
      }),
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      removalPolicy: RemovalPolicy.RETAIN,
    });
  }
}
