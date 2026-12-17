import { describe, expect, it } from "vitest";
import goldenJson from "../../eval/golden-dec4-6.json";
import { replayInputAt } from "./replay";
import { REPLAY_ROUTE_ID, STRETCHES, type Golden } from "./shared";

const golden = goldenJson as Golden;

describe("replayInputAt", () => {
  it("returns s01 through s04 in time order and weather in route order", () => {
    const t = "2026-12-04T21:00:00+05:30";
    const input = replayInputAt({ ...golden, signals: golden.signals.toReversed() }, t);
    const expectedSignals = golden.signals
      .filter(({ id }) => ["s01", "s02", "s03", "s04"].includes(id))
      .map(({ t: ts, source, text, url }) => ({ ts, source, text, url }));

    expect(input.routeId).toBe(REPLAY_ROUTE_ID);
    expect(input.now).toBe(t);
    expect(input.stretches).toEqual(STRETCHES);
    expect(input.signals).toEqual(expectedSignals);
    expect(input.weather.map(({ stretchId, ts }) => ({ stretchId, ts }))).toEqual(
      STRETCHES.map(({ id }) => ({ stretchId: id, ts: t })),
    );
  });

  it("includes signals at t and excludes signals exactly 24 hours earlier", () => {
    const t = "2026-12-05T06:00:00+05:30";
    const { signals } = replayInputAt(golden, t);

    expect(signals.map(({ ts }) => ts)).toEqual([
      "2026-12-04T13:00:00+05:30",
      "2026-12-04T16:00:00+05:30",
      "2026-12-04T20:00:00+05:30",
      "2026-12-04T22:00:00+05:30",
      t,
    ]);
  });

  it("sums the six archived snowfall readings for Atal South from 19:00", () => {
    const { weather } = replayInputAt(golden, "2026-12-04T19:00:00+05:30");
    const south = weather.find(({ stretchId }) => stretchId === "atal-south");

    // The archive records 0 + 0 + 0 + 0.98 + 0.77 + 0.77 cm, rounded to 2.5 cm.
    expect(south?.snowfallNext6hCm).toBe(2.5);
  });
});
