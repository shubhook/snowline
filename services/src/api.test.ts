import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handler, toRouteResponse } from "./api";
import { latestStatus } from "./db";
import { REPLAY_FROM, REPLAY_ROUTE_ID, REPLAY_TO, ROUTE_ID, STRETCHES, type RouteResponse, type StatusItem } from "./shared";

vi.mock("./db", () => ({ latestStatus: vi.fn() }));

const lookup = vi.mocked(latestStatus);
const replayTime = "2026-12-04T20:00:00+05:30";
const liveStatus: StatusItem = {
  routeId: ROUTE_ID,
  ts: "2026-12-17T09:00:00+05:30",
  verdict: "go",
  reason: "Stored reason",
  stretches: STRETCHES.map(({ id }) => ({
    id,
    status: "open",
    confidence: 0.8,
    reason: "No closure reported.",
    source: "none",
    sourceUrl: null,
    lastConfirmed: null,
  })),
  weather: [],
  model: "test-model",
  latencyMs: 123,
};

function request(rawPath: string, queryStringParameters?: Record<string, string>) {
  return handler({ rawPath, queryStringParameters } as APIGatewayProxyEventV2);
}

beforeEach(() => lookup.mockReset().mockResolvedValue(null));
afterEach(() => vi.useRealTimers());

describe("/route", () => {
  it("returns the live response in route order and defaults departure to now in IST", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-17T04:30:00Z"));
    lookup.mockResolvedValue({ ...liveStatus, stretches: liveStatus.stretches.toReversed() });

    const result = await request("/route");
    const expected: RouteResponse = {
      routeId: ROUTE_ID,
      mode: "live",
      asOf: liveStatus.ts,
      departAt: "2026-12-17T10:00:00+05:30",
      verdict: "go",
      reason: "All 5 stretches open, no snow expected.",
      stretches: STRETCHES.map((stretch, index) => ({ ...liveStatus.stretches[index], ...stretch })),
    };
    expect(result).toEqual({
      statusCode: 200,
      headers: { "content-type": "application/json" },
      body: expect.any(String),
    });
    const body = JSON.parse(result.body!);
    expect(body).toEqual(expected);
    expect(body.stretches).toHaveLength(5);
    expect(lookup).toHaveBeenCalledExactlyOnceWith(ROUTE_ID);
  });

  it("uses the requested departure time", async () => {
    lookup.mockResolvedValue(liveStatus);
    const result = await request("/route", { depart: "2026-12-17T11:00:00Z" });
    expect(result.statusCode).toBe(200);
    expect(JSON.parse(result.body!).departAt).toBe("2026-12-17T16:30:00+05:30");
  });

  it("rejects an invalid departure time before querying", async () => {
    expect((await request("/route", { depart: "garbage" })).statusCode).toBe(400);
    expect(lookup).not.toHaveBeenCalled();
  });

  it("returns 503 when there is no live status", async () => {
    expect(await request("/route")).toEqual({
      statusCode: 503,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ error: "no status yet" }),
    });
  });
});

describe("/replay", () => {
  it.each([replayTime, "2026-12-04T14:30:00Z"])("queries the replay partition for %s in IST", async (t) => {
    const ts = "2026-12-04T19:00:00+05:30";
    lookup.mockResolvedValue({ ...liveStatus, routeId: REPLAY_ROUTE_ID, ts });
    const result = await request("/replay", { t });

    expect(result.statusCode).toBe(200);
    expect(JSON.parse(result.body!)).toMatchObject({
      routeId: REPLAY_ROUTE_ID,
      mode: "replay",
      asOf: ts,
      departAt: replayTime,
    });
    expect(lookup).toHaveBeenCalledExactlyOnceWith(REPLAY_ROUTE_ID, replayTime);
  });

  it.each([
    undefined,
    "garbage",
    "2026-12-03T23:59:59+05:30",
    "2026-12-07T00:00:01+05:30",
  ])("returns 400 for invalid replay time %s before querying", async (t) => {
    expect((await request("/replay", t === undefined ? undefined : { t })).statusCode).toBe(400);
    expect(lookup).not.toHaveBeenCalled();
  });

  it.each([REPLAY_FROM, replayTime, REPLAY_TO])("returns 404 when no item exists at or before %s", async (t) => {
    expect((await request("/replay", { t })).statusCode).toBe(404);
    expect(lookup).toHaveBeenCalledExactlyOnceWith(REPLAY_ROUTE_ID, t);
  });
});

it("returns JSON 404 for an unknown path", async () => {
  expect(await request("/unknown")).toEqual({
    statusCode: 404,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ error: "not found" }),
  });
  expect(lookup).not.toHaveBeenCalled();
});

it("recomputes the verdict and reason after the 4x4 cutoff", () => {
  const item: StatusItem = {
    ...liveStatus,
    verdict: "go_4x4",
    stretches: liveStatus.stretches.map((stretch) =>
      stretch.id === "atal-south" ? { ...stretch, status: "4x4_only" } : stretch,
    ),
  };

  const result = toRouteResponse(item, "live", "2026-12-17T16:30:00+05:30");
  expect(result.verdict).toBe("dont_go");
  expect(result.reason).toContain("closes at 4 pm");
});
