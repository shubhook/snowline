import { App } from "aws-cdk-lib";
import { SnowlineStack } from "../lib/stack";

const app = new App();
new SnowlineStack(app, "Snowline", {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION ?? "ap-south-1" },
});
