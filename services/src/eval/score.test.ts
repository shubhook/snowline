import { describe, expect, it } from "vitest";
import goldenJson from "../../../eval/golden-dec4-6.json";
import { STRETCHES, type Golden } from "../shared";
import { score, type Prediction } from "./score";

const golden = goldenJson as Golden;
const perfect = golden.checkpoints.map(({ id, expected }): Prediction => ({
  checkpointId: id,
  ...expected,
  latencyMs: 100,
}));

describe("score", () => {
  it("gives perfect predictions 100 even when they arrive out of order", () => {
    expect(score(golden, perfect.toReversed())).toEqual({
      score: 100,
      statusAccuracy: 1,
      perStretch: { manali: 1, solang: 1, "atal-south": 1, "atal-north": 1, sissu: 1 },
      verdictAccuracy: 1,
      earlyWarningHours: 3,
      p95LatencyMs: 100,
    });
  });

  it("gives all wrong predictions 0", () => {
    const predictions = perfect.map((prediction): Prediction => ({
      ...prediction,
      stretches: Object.fromEntries(STRETCHES.map(({ id }) => [
        id,
        prediction.stretches[id] === "unknown" ? "open" : "unknown",
      ])) as Prediction["stretches"],
      verdict: prediction.verdict === "go" ? "go_4x4" : "go",
    }));

    expect(score(golden, predictions)).toMatchObject({
      score: 0,
      statusAccuracy: 0,
      perStretch: { manali: 0, solang: 0, "atal-south": 0, "atal-north": 0, sissu: 0 },
      verdictAccuracy: 0,
      earlyWarningHours: null,
    });
  });

  it("counts one wrong stretch in one checkpoint", () => {
    const first = perfect[0];
    const wrong = { ...first, stretches: { ...first.stretches, manali: "unknown" as const } };
    const report = score(golden, [wrong, ...perfect.slice(1)]);

    expect(report).toMatchObject({
      score: 99,
      statusAccuracy: 79 / 80,
      perStretch: { manali: 15 / 16, solang: 1, "atal-south": 1, "atal-north": 1, sissu: 1 },
      verdictAccuracy: 1,
    });
  });

  it("counts a missing checkpoint as wrong for all stretches and the verdict", () => {
    expect(score(golden, perfect.slice(1))).toMatchObject({
      score: 94,
      statusAccuracy: 15 / 16,
      perStretch: { manali: 15 / 16, solang: 15 / 16, "atal-south": 15 / 16, "atal-north": 15 / 16, sissu: 15 / 16 },
      verdictAccuracy: 15 / 16,
    });
  });

  it("uses the earliest warning in time order and rounds to one decimal", () => {
    const reversed = {
      ...golden,
      checkpoints: golden.checkpoints.toReversed(),
      firstOfficialClosure: { ...golden.firstOfficialClosure, t: "2026-12-04T16:08:00+05:30" },
    };
    expect(score(reversed, perfect).earlyWarningHours).toBe(3.1);
  });

  it("gives negative warning hours when the first warning is late", () => {
    expect(score(golden, perfect.slice(3)).earlyWarningHours).toBe(-4);
  });

  it("gives null warning hours when no verdict is dont_go", () => {
    expect(score(golden, [perfect[0]]).earlyWarningHours).toBeNull();
  });

  it("uses nearest-rank p95 for unsorted latencies from 100 to 2000 ms", () => {
    const checkpoints = Array.from({ length: 20 }, (_, index) => ({
      ...golden.checkpoints[0],
      id: `checkpoint-${index}`,
    }));
    const predictions = checkpoints.map(({ id, expected }, index) => ({
      checkpointId: id,
      ...expected,
      latencyMs: (20 - index) * 100,
    }));

    expect(score({ ...golden, checkpoints }, predictions).p95LatencyMs).toBe(1900);
  });
});
