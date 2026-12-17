// Whole backend in one stack. Schemas and data flow: ARCHITECTURE.md.
import { fileURLToPath } from "node:url";
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from "aws-cdk-lib";
import { HttpApi, HttpMethod, CorsHttpMethod } from "aws-cdk-lib/aws-apigatewayv2";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import { AttributeType, BillingMode, Table } from "aws-cdk-lib/aws-dynamodb";
import { Rule, Schedule } from "aws-cdk-lib/aws-events";
import { LambdaFunction } from "aws-cdk-lib/aws-events-targets";
import { Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { Topic } from "aws-cdk-lib/aws-sns";
import type { Construct } from "constructs";

const src = (file: string) => fileURLToPath(new URL(`../../services/src/${file}`, import.meta.url));
const lockFile = fileURLToPath(new URL("../../pnpm-lock.yaml", import.meta.url));

export class SnowlineStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const events = new Table(this, "Events", {
      tableName: "snowline-events",
      partitionKey: { name: "routeId", type: AttributeType.STRING },
      sortKey: { name: "sk", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.DESTROY,
    });
    const status = new Table(this, "Status", {
      tableName: "snowline-status",
      partitionKey: { name: "routeId", type: AttributeType.STRING },
      sortKey: { name: "ts", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.DESTROY,
    });
    const alerts = new Topic(this, "RouteAlerts", { topicName: "snowline-route-alerts" });

    const env = {
      EVENTS_TABLE: events.tableName,
      STATUS_TABLE: status.tableName,
      ALERT_TOPIC_ARN: alerts.topicArn,
      // Set at deploy time: GEMINI_API_KEY=... GROQ_API_KEY=... pnpm --filter @snowline/infra deploy
      GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? "",
      GROQ_API_KEY: process.env.GROQ_API_KEY ?? "",
    };
    const fn = (name: string, file: string, timeout: number) =>
      new NodejsFunction(this, name, {
        entry: src(file),
        handler: "handler",
        runtime: Runtime.NODEJS_22_X,
        timeout: Duration.seconds(timeout),
        memorySize: 512,
        depsLockFilePath: lockFile,
        environment: env,
      });

    const tick = fn("Tick", "tick.ts", 120);
    events.grantReadWriteData(tick);
    status.grantReadWriteData(tick);
    alerts.grantPublish(tick);
    new Rule(this, "Every10Min", {
      schedule: Schedule.rate(Duration.minutes(10)),
      targets: [new LambdaFunction(tick)],
    });

    const api = fn("Api", "api.ts", 10);
    status.grantReadData(api);
    const http = new HttpApi(this, "HttpApi", {
      corsPreflight: { allowOrigins: ["*"], allowMethods: [CorsHttpMethod.GET] },
    });
    const integration = new HttpLambdaIntegration("ApiIntegration", api);
    http.addRoutes({ path: "/route", methods: [HttpMethod.GET], integration });
    http.addRoutes({ path: "/replay", methods: [HttpMethod.GET], integration });

    new CfnOutput(this, "ApiUrl", { value: http.apiEndpoint });
    new CfnOutput(this, "AlertTopicArn", { value: alerts.topicArn });
  }
}
