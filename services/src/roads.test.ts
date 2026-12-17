import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EVENTS_TABLE } from "./db";
import { parseRoadTable, pollRoads } from "./roads";

const { send } = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("./db", () => ({ doc: { send }, EVENTS_TABLE: "test-events" }));

const fixture = readFileSync(new URL("./fixtures/lahaul-road-status.html", import.meta.url), "utf8");
const normalized = "Delhi to Manali: Open; Manali to Keylong: Open; Keylong to Kaza: Closed; Keylong to Leh: Open";
const now = new Date("2026-12-17T04:50:27Z");
const ts = "2026-12-17T10:20:27+05:30";
const url = "https://hplahaulspiti.nic.in/road-status/";
const stateKey = { routeId: "manali-sissu", sk: "state#roads" };

function stateFor(text: string) {
  return { ...stateKey, text, hash: createHash("sha256").update(text).digest("hex") };
}

it("parses the four corridors from the saved table in page order", () => {
  expect(parseRoadTable(fixture)).toEqual([
    { corridor: "Delhi to Manali", status: "Open" },
    { corridor: "Manali to Keylong", status: "Open" },
    { corridor: "Keylong to Kaza", status: "Closed" },
    { corridor: "Keylong to Leh", status: "Open" },
  ]);
});

describe("pollRoads", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    { name: "first poll", html: fixture, text: normalized, prior: undefined },
    {
      name: "changed status",
      html: fixture.replace("Closed", "Open"),
      text: normalized.replace("Closed", "Open"),
      prior: stateFor(normalized),
    },
  ])("writes the event before saving state on $name", async ({ html, text, prior }) => {
    fetchMock.mockResolvedValue(new Response(html));
    send.mockResolvedValueOnce({ Item: prior });
    const state = stateFor(text);
    const event = {
      routeId: stateKey.routeId,
      ts,
      sk: `${ts}#roads#${state.hash.slice(0, 8)}`,
      source: "roads",
      text: `Lahaul-Spiti road status: ${text}`,
      url,
    };

    expect(await pollRoads(now)).toEqual(event);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(url);
    const commands = send.mock.calls.map(([command]) => command);
    expect(commands).toEqual([expect.any(GetCommand), expect.any(PutCommand), expect.any(PutCommand)]);
    expect(commands.map(({ input }) => input)).toEqual([
      { TableName: EVENTS_TABLE, Key: stateKey, ConsistentRead: true },
      { TableName: EVENTS_TABLE, Item: event },
      { TableName: EVENTS_TABLE, Item: state },
    ]);
  });

  it("skips writes when only whitespace and markup change", async () => {
    fetchMock.mockResolvedValue(new Response(fixture.replace("Delhi to Manali", "Delhi &nbsp; to <em>Manali</em>")));
    send.mockResolvedValueOnce({ Item: stateFor(normalized) });

    expect(await pollRoads(now)).toBeNull();
    expect(send).toHaveBeenCalledExactlyOnceWith(expect.any(GetCommand));
  });

  it.each(["", "<table><tr><td>Delhi to Manali</td></tr></table>"])(
    "logs invalid HTML and leaves state untouched (%j)",
    async (html) => {
      fetchMock.mockResolvedValue(new Response(html));

      expect(await pollRoads(now)).toBeNull();
      expect(console.error).toHaveBeenCalledOnce();
      expect(send).not.toHaveBeenCalled();
    },
  );

  it("logs an HTTP error and leaves state untouched", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }));

    expect(await pollRoads(now)).toBeNull();
    expect(console.error).toHaveBeenCalledOnce();
    expect(send).not.toHaveBeenCalled();
  });

  it("logs a network error and leaves state untouched", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));

    expect(await pollRoads(now)).toBeNull();
    expect(console.error).toHaveBeenCalledOnce();
    expect(send).not.toHaveBeenCalled();
  });
});
