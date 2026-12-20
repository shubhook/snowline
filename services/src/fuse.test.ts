import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fuse, fuseInputFromEvents, normalize } from "./fuse";
import { ROUTE_ID, STRETCHES, type FuseOutput, type SignalEvent, type StretchId } from "./shared";

const now = "2026-12-05T10:00:00+05:30";
const input = fuseInputFromEvents(ROUTE_ID, now, []);
const output: FuseOutput = {
  stretches: STRETCHES.map(({ id }) => ({
    id,
    status: "open",
    confidence: 0.8,
    reason: "The road table reports Manali to Keylong open.",
    source: "roads",
    sourceUrl: "https://example.com/roads",
    lastConfirmed: now,
  })),
};
const unknown = (id: StretchId) => ({
  id,
  status: "unknown",
  confidence: 0,
  reason: "No valid model output.",
  source: "none",
  sourceUrl: null,
  lastConfirmed: null,
});

describe("normalize", () => {
  it("preserves valid output and sorts reordered stretches", () => {
    expect(normalize(output)).toEqual(output);
    expect(normalize({ stretches: output.stretches.toReversed() })).toEqual(output);
  });

  it.each([
    { name: "missing stretch", entry: null },
    { name: "bad id", entry: { ...output.stretches[0], id: "keylong" } },
    { name: "bad status", entry: { ...output.stretches[0], status: "blocked" } },
    { name: "negative confidence", entry: { ...output.stretches[0], confidence: -0.1 } },
    { name: "confidence above one", entry: { ...output.stretches[0], confidence: 1.1 } },
    { name: "NaN confidence", entry: { ...output.stretches[0], confidence: NaN } },
  ])("uses unknown for $name and keeps valid stretches", ({ entry }) => {
    expect(normalize({ stretches: [entry, ...output.stretches.slice(1)] })).toEqual({
      stretches: [unknown("manali"), ...output.stretches.slice(1)],
    });
  });

  it("keeps a valid status when only the other fields are bad", () => {
    const { id, status, confidence } = output.stretches[0];
    const raw = { id, status, confidence, reason: "a".repeat(95), source: "other" };
    expect(normalize({ stretches: [raw, ...output.stretches.slice(1)] }).stretches[0]).toEqual({
      id, status, confidence, reason: "a".repeat(90), source: "none", sourceUrl: null, lastConfirmed: null,
    });
  });

  it.each([null, "invalid", {}])("returns five unknown stretches for %j", (raw) => {
    expect(normalize(raw)).toEqual({ stretches: STRETCHES.map(({ id }) => unknown(id)) });
  });
});

it("builds input from recent signals and the newest weather per stretch", () => {
  const roads = (ts: string): SignalEvent => ({
    routeId: ROUTE_ID,
    sk: `${ts}#roads#table`,
    ts,
    source: "roads",
    text: "Manali to Keylong: Open",
    url: "https://example.com/roads",
  });
  const weather = (stretchId: StretchId, ts: string, tempC: number) => ({
    routeId: ROUTE_ID,
    sk: `${ts}#weather#${stretchId}`,
    ts,
    source: "weather" as const,
    stretchId,
    weather: { snowfallNext6hCm: 0, snowfallNext24hCm: 2, snowfallPast24hCm: 5, tempC, visibilityM: 800 },
  });
  const yesterday = "2026-12-04T11:00:00+05:30";
  const report = { ...roads(now), sk: `${now}#post#police`, source: "post" as const, text: "Tunnel closed" };
  const south = weather("atal-south", now, -6);
  const manali = weather("manali", yesterday, 1);
  const events = [
    report, south, roads("2026-12-04T09:59:59+05:30"), roads(yesterday), manali,
    roads("2026-12-04T10:00:00+05:30"), weather("atal-south", yesterday, -3),
    roads("2026-12-05T10:00:01+05:30"),
  ];

  expect(fuseInputFromEvents(ROUTE_ID, now, events)).toEqual({
    routeId: ROUTE_ID,
    now,
    stretches: STRETCHES,
    signals: [
      { ts: yesterday, source: "roads", text: "Manali to Keylong: Open", url: "https://example.com/roads" },
      { ts: now, source: "post", text: "Tunnel closed", url: "https://example.com/roads" },
    ],
    weather: [manali, south].map(({ stretchId, ts, weather }) => ({ stretchId, ts, ...weather })),
  });
  expect(events[0]).toBe(report);
});

describe("fuse", () => {
  const fetchMock = vi.fn<typeof fetch>();
  const geminiReply = (text: string) => Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
  const groqReply = () => Response.json({ choices: [{ message: { content: JSON.stringify(output) } }] });

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("GEMINI_API_KEY", "test-gemini");
    vi.stubEnv("GROQ_API_KEY", "test-groq");
    vi.stubEnv("GEMINI_MODEL", undefined);
    vi.stubEnv("GROQ_MODEL", undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("sends the input to Gemini and returns normalized output", async () => {
    fetchMock.mockResolvedValueOnce(geminiReply(JSON.stringify(output)));
    const timeout = vi.spyOn(AbortSignal, "timeout");

    const result = await fuse(input);

    expect(result).toEqual({ model: "gemini-3.5-flash-lite", output, latencyMs: expect.any(Number) });
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    expect(timeout).toHaveBeenCalledExactlyOnceWith(20_000);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": "test-gemini" },
        signal: expect.any(AbortSignal),
        body: expect.any(String),
      },
    );
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      contents: [{ parts: [{ text: expect.stringContaining(`FuseInput:\n${JSON.stringify(input)}`) }] }],
      generationConfig: { temperature: 0, responseMimeType: "application/json" },
    });
  });

  it("calls Groq after Gemini returns HTTP 429", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 429 })).mockResolvedValueOnce(groqReply());

    expect(await fuse(input)).toMatchObject({ model: "groq/llama-3.3-70b-versatile", output });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenLastCalledWith("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer test-groq" },
      signal: expect.any(AbortSignal),
      body: expect.any(String),
    });
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      model: "llama-3.3-70b-versatile",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: expect.stringContaining(`FuseInput:\n${JSON.stringify(input)}`) }],
    });
  });

  it("reports both errors when both providers fail", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 })).mockRejectedValueOnce(new Error("offline"));

    await expect(fuse(input)).rejects.toThrow(/Gemini failed:.*503.*Groq failed:.*offline/);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("falls back to Groq for non-JSON model text", async () => {
    fetchMock.mockResolvedValueOnce(geminiReply("unparseable")).mockResolvedValueOnce(groqReply());

    expect(await fuse(input)).toMatchObject({ model: "groq/llama-3.3-70b-versatile", output });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("falls back to Groq on timeout", async () => {
    fetchMock.mockRejectedValueOnce(new DOMException("Timed out", "TimeoutError")).mockResolvedValueOnce(groqReply());

    expect(await fuse(input)).toMatchObject({ model: "groq/llama-3.3-70b-versatile", output });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("skips Gemini if its key is missing and uses the configured Groq model", async () => {
    vi.stubEnv("GEMINI_API_KEY", undefined);
    vi.stubEnv("GROQ_MODEL", "custom-groq-model");
    fetchMock.mockResolvedValueOnce(groqReply());

    expect(await fuse(input)).toMatchObject({ model: "groq/custom-groq-model", output });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("normalizes valid JSON with a missing stretch and uses the configured Gemini model", async () => {
    vi.stubEnv("GEMINI_MODEL", "custom-gemini-model");
    fetchMock.mockResolvedValueOnce(geminiReply(JSON.stringify({ stretches: output.stretches.slice(1) })));

    expect(await fuse(input)).toMatchObject({
      model: "custom-gemini-model",
      output: { stretches: [unknown("manali"), ...output.stretches.slice(1)] },
    });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      "https://generativelanguage.googleapis.com/v1beta/models/custom-gemini-model:generateContent",
      expect.any(Object),
    );
  });
});
