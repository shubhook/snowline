// S-203: GET /route and GET /replay?t=. Contract: ARCHITECTURE.md. See specs/S-203.md.
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { latestStatus } from "./db";
import {
  REPLAY_FROM, REPLAY_ROUTE_ID, REPLAY_TO, ROUTE_ID, STRETCHES, toIstIso,
  type ApiError, type RouteResponse, type StatusItem,
} from "./shared";
import { verdict } from "./verdict";

export function toRouteResponse(
  item: StatusItem,
  mode: RouteResponse["mode"],
  departAt: string,
): RouteResponse {
  return {
    routeId: item.routeId,
    mode,
    asOf: item.ts,
    departAt,
    ...verdict(item.stretches, item.weather, departAt),
    stretches: STRETCHES.flatMap((stretch) => {
      const status = item.stretches.find(({ id }) => id === stretch.id);
      return status ? [{ ...status, ...stretch }] : [];
    }),
  };
}

function json(statusCode: number, body: RouteResponse | ApiError): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  const query = event.queryStringParameters;
  if (event.rawPath === "/route") {
    const depart = query?.depart === undefined ? new Date() : new Date(query.depart);
    if (Number.isNaN(depart.getTime())) return json(400, { error: "invalid depart" });

    const item = await latestStatus(ROUTE_ID);
    if (!item) return json(503, { error: "no status yet" });
    return json(200, toRouteResponse(item, "live", toIstIso(depart)));
  }

  if (event.rawPath === "/replay") {
    const time = Date.parse(query?.t ?? "");
    if (Number.isNaN(time) || time < Date.parse(REPLAY_FROM) || time > Date.parse(REPLAY_TO)) {
      return json(400, { error: "t must be a date in the replay window" });
    }

    const departAt = toIstIso(new Date(time));
    const item = await latestStatus(REPLAY_ROUTE_ID, departAt);
    if (!item) return json(404, { error: "not found" });
    return json(200, toRouteResponse(item, "replay", departAt));
  }

  return json(404, { error: "not found" });
}
