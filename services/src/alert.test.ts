import { PublishCommand } from "@aws-sdk/client-sns";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { maybeAlert } from "./alert";
import { mockRoute } from "./mock";
import { REPLAY_ROUTE_ID, type StatusItem } from "./shared";

const { send } = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("@aws-sdk/client-sns", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@aws-sdk/client-sns")>()),
  SNSClient: class {
    send = send;
  },
}));

const topicArn = "arn:aws:sns:ap-south-1:123456789012:snowline-alerts";
const closed: StatusItem = {
  routeId: mockRoute.routeId,
  ts: mockRoute.asOf,
  verdict: "dont_go",
  reason: mockRoute.reason,
  stretches: mockRoute.stretches,
  weather: [],
  model: "mock",
  latencyMs: 0,
};
const open: StatusItem = { ...closed, verdict: "go" };
const fourByFour: StatusItem = { ...closed, verdict: "go_4x4" };

beforeEach(() => {
  vi.stubEnv("ALERT_TOPIC_ARN", topicArn);
  send.mockReset().mockResolvedValue({});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("maybeAlert", () => {
  it("publishes the reason, each stretch and the IST timestamp when the route closes", async () => {
    expect(await maybeAlert(open, closed)).toBe(true);
    expect(send).toHaveBeenCalledOnce();
    const command = send.mock.calls[0][0] as PublishCommand;
    expect(command).toBeInstanceOf(PublishCommand);
    expect(command.input).toEqual({
      TopicArn: topicArn,
      Subject: "Snowline: Manali to Sissu is now Don't go",
      Message: [
        mockRoute.reason,
        "Manali: open",
        "Solang Nala: closed",
        "Atal Tunnel South Portal: closed",
        "Atal Tunnel North Portal: closed",
        "Sissu: closed",
        "As of 2026-12-05T10:00:00+05:30",
      ].join("\n"),
    });
    expect(command.input.Subject?.length).toBeLessThanOrEqual(100);
  });

  it("publishes when the route becomes 4x4 only", async () => {
    expect(await maybeAlert(open, fourByFour)).toBe(true);
    expect(send).toHaveBeenCalledOnce();
    const command = send.mock.calls[0][0] as PublishCommand;
    expect(command.input.Subject).toBe("Snowline: Manali to Sissu is now Go with 4x4");
    expect(command.input.Subject?.length).toBeLessThanOrEqual(100);
  });

  it.each([
    ["an improved verdict", closed, open],
    ["an unchanged verdict", closed, closed],
    ["the first verdict", null, closed],
    ["a replay verdict", { ...open, routeId: REPLAY_ROUTE_ID }, { ...closed, routeId: REPLAY_ROUTE_ID }],
  ] as const)("skips %s", async (_case, prev, next) => {
    expect(await maybeAlert(prev, next)).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it("logs and skips when the topic ARN is empty", async () => {
    vi.stubEnv("ALERT_TOPIC_ARN", "");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await maybeAlert(open, closed)).toBe(false);
    expect(warn).toHaveBeenCalledOnce();
    expect(send).not.toHaveBeenCalled();
  });

  it("logs a publish error and returns false", async () => {
    const error = new Error("SNS unavailable");
    send.mockRejectedValueOnce(error);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await maybeAlert(open, closed)).toBe(false);
    expect(log).toHaveBeenCalledWith("Route alert publish failed", error);
  });
});
