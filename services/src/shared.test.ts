import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { mockReplayAt, mockRoute } from "./mock";
import { STRETCHES, toIstIso, type Golden } from "./shared";

const golden = JSON.parse(
  readFileSync(new URL("../../eval/golden-dec4-6.json", import.meta.url), "utf8"),
) as Golden;
const ids = STRETCHES.map((s) => s.id);

describe("contract", () => {
  it("has 5 stretches in route order", () => {
    expect(ids).toEqual(["manali", "solang", "atal-south", "atal-north", "sissu"]);
  });

  it("formats IST timestamps", () => {
    expect(toIstIso(new Date("2026-12-05T04:30:00Z"))).toBe("2026-12-05T10:00:00+05:30");
  });

  it("mock responses cover every stretch", () => {
    expect(mockRoute.stretches.map((s) => s.id)).toEqual(ids);
    expect(mockReplayAt("2026-12-03T00:00:00+05:30")).toBeNull();
    expect(mockReplayAt("2026-12-04T21:00:00+05:30")?.verdict).toBe("dont_go");
  });
});

describe("golden file", () => {
  it("has a status for every stretch and a source on every checkpoint", () => {
    expect(golden.checkpoints.length).toBeGreaterThanOrEqual(12);
    for (const c of golden.checkpoints) {
      expect(Object.keys(c.expected.stretches).sort()).toEqual([...ids].sort());
      expect(c.sources.length).toBeGreaterThan(0);
      for (const url of c.sources) expect(url).toMatch(/^https:\/\//);
      if (c.inferred) expect(c.inferredNote).toBeTruthy();
    }
  });

  it("is in time order with IST offsets", () => {
    const times = [...golden.signals.map((s) => s.t), ...golden.checkpoints.map((c) => c.t)];
    for (const t of times) expect(t).toMatch(/\+05:30$/);
    const cps = golden.checkpoints.map((c) => Date.parse(c.t));
    expect(cps).toEqual([...cps].sort((a, b) => a - b));
  });
});
