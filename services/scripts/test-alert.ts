import { maybeAlert } from "../src/alert";
import { mockRoute } from "../src/mock";
import type { StatusItem } from "../src/shared";

const sample: StatusItem = {
  routeId: mockRoute.routeId,
  ts: mockRoute.asOf,
  verdict: mockRoute.verdict,
  reason: mockRoute.reason,
  stretches: mockRoute.stretches,
  weather: [],
  model: "mock",
  latencyMs: 0,
};

if (await maybeAlert({ ...sample, verdict: "go" }, sample)) {
  console.log("Sample route alert published");
} else {
  process.exitCode = 1;
}
