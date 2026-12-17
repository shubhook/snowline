import { describe, expect, it } from "vitest";
import { STRETCHES } from "./shared";
import type { FuseInput, Status, StretchId, StretchStatus, WeatherReading } from "./shared";
import { verdict } from "./verdict";

const morning = "2026-12-05T10:00:00+05:30";
const cutoffDeparture = "2026-12-05T15:00:00+05:30";

function statuses(overrides: Partial<Record<StretchId, Status>> = {}): StretchStatus[] {
  return STRETCHES.map(({ id }) => ({
    id,
    status: overrides[id] ?? "open",
    confidence: 1,
    reason: "Closed to tourists.",
    source: "none",
    sourceUrl: null,
    lastConfirmed: null,
  }));
}

function reading(stretchId: StretchId, snow: Partial<WeatherReading>): FuseInput["weather"][number] {
  return {
    stretchId,
    ts: morning,
    snowfallNext6hCm: 0,
    snowfallNext24hCm: 0,
    snowfallPast24hCm: 0,
    tempC: 0,
    visibilityM: 1000,
    ...snow,
  };
}

describe("verdict", () => {
  it("names the first closed stretch in route order, ahead of heavy snow", () => {
    const stretches = statuses({ "atal-south": "closed", sissu: "closed" }).reverse();
    const weather = [reading("sissu", { snowfallNext6hCm: 7.9 })];
    const result = verdict(stretches, weather, morning);

    expect(result).toEqual({
      verdict: "dont_go",
      reason: "Atal Tunnel South Portal closed: Closed to tourists.",
    });
    expect(result.reason.length).toBeLessThanOrEqual(90);
  });

  it("keeps a long closure reason on one line and within 90 characters", () => {
    const stretches = statuses({ sissu: "closed" }).map((stretch) => ({
      ...stretch,
      reason: "Road closed.\n" + "Crews are clearing snow. ".repeat(8),
    }));
    const result = verdict(stretches, [], morning);

    expect(result.reason).toMatch(/^Sissu closed: Road closed\. Crews are clearing snow\./);
    expect(result.reason).not.toContain("\n");
    expect(result.reason.length).toBeLessThanOrEqual(90);
  });

  it("names the stretch with the most snow in the next six hours, ahead of the cutoff", () => {
    const weather = [
      reading("atal-north", { snowfallNext6hCm: 5 }),
      reading("sissu", { snowfallNext6hCm: 7.9 }),
    ];
    const result = verdict(statuses({ solang: "4x4_only" }), weather, cutoffDeparture);

    expect(result).toEqual({
      verdict: "dont_go",
      reason: "Heavy snow expected at Sissu: 7.9 cm in the next 6 h.",
    });
    expect(result.reason.length).toBeLessThanOrEqual(90);
  });

  it("blocks travel at exactly 5 cm in the next six hours", () => {
    const weather = [reading("atal-south", { snowfallNext6hCm: 5 })];
    expect(verdict(statuses(), weather, morning).verdict).toBe("dont_go");
  });

  it.each([
    ["2026-12-05T14:59:00+05:30", "go_4x4"],
    [cutoffDeparture, "dont_go"],
    ["2026-12-05T09:29:00Z", "go_4x4"],
    ["2026-12-05T09:30:00Z", "dont_go"],
    ["2026-12-05T04:30:00-05:00", "dont_go"],
  ])("uses a 60-minute ETA and the 4 pm IST cutoff for departure %s", (departAt, expected) => {
    const result = verdict(statuses({ solang: "4x4_only" }), [], departAt);

    expect(result.verdict).toBe(expected);
    expect(result.reason).toBe(expected === "dont_go"
      ? "Too late: 4x4 entry at Atal Tunnel South Portal closes at 4 pm."
      : "4x4 only at Solang Nala. Go early, back before dark.");
    expect(result.reason.length).toBeLessThanOrEqual(90);
  });

  it.each(["snowfallNext24hCm", "snowfallPast24hCm"])(
    "applies 4x4 conditions at exactly 5 cm for %s",
    (field) => {
      const weather = [reading("atal-north", { [field]: 5 })];
      const result = verdict(statuses(), weather, morning);

      expect(result).toEqual({
        verdict: "go_4x4",
        reason: "4x4 only at Atal Tunnel North Portal. Go early, back before dark.",
      });
      expect(result.reason.length).toBeLessThanOrEqual(90);
      expect(verdict(statuses(), weather, cutoffDeparture).verdict).toBe("dont_go");
    },
  );

  it("gives unknown stretches a 4x4 verdict even after the cutoff", () => {
    const result = verdict(statuses({ sissu: "unknown" }), [], cutoffDeparture);

    expect(result).toEqual({ verdict: "go_4x4", reason: "No recent report for Sissu. Carry chains." });
    expect(result.reason.length).toBeLessThanOrEqual(90);
  });

  it.each([
    { conditions: "missing weather", weather: [] },
    {
      conditions: "snow below the thresholds",
      weather: [reading("sissu", {
        snowfallNext6hCm: 4.9,
        snowfallNext24hCm: 4.9,
        snowfallPast24hCm: 4.9,
      })],
    },
  ])("allows open stretches with $conditions", ({ weather }) => {
    const result = verdict(statuses(), weather, cutoffDeparture);

    expect(result).toEqual({ verdict: "go", reason: "All 5 stretches open, no snow expected." });
    expect(result.reason.length).toBeLessThanOrEqual(90);
  });
});
