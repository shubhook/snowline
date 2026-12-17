// S-203: GET /route and GET /replay?t=. Contract: ARCHITECTURE.md. See specs/S-203.md.
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  void event;
  return { statusCode: 501, body: JSON.stringify({ error: "not implemented: S-203" }) };
}
