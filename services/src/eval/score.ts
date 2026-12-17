// S-105: score predictions against the golden timeline. See specs/S-105.md.
import { STRETCHES, type Golden, type Status, type StretchId, type Verdict } from "../shared";

export interface Prediction {
  checkpointId: string;
  stretches: Record<StretchId, Status>;
  verdict: Verdict;
  latencyMs: number;
}

export interface EvalReport {
  score: number; // 0..100
  statusAccuracy: number; // 0..1, all (checkpoint, stretch) pairs
  perStretch: Record<StretchId, number>; // 0..1
  verdictAccuracy: number; // 0..1
  earlyWarningHours: number | null; // hours before firstOfficialClosure the verdict first said dont_go
  p95LatencyMs: number;
}

export function score(golden: Golden, predictions: Prediction[]): EvalReport {
  const byId = new Map(predictions.map((prediction) => [prediction.checkpointId, prediction]));
  const perStretch: EvalReport["perStretch"] = {
    manali: 0,
    solang: 0,
    "atal-south": 0,
    "atal-north": 0,
    sissu: 0,
  };
  let matchingStatuses = 0;
  let matchingVerdicts = 0;
  let firstWarning = Infinity;

  for (const { id, t, expected } of golden.checkpoints) {
    const prediction = byId.get(id);
    if (!prediction) continue;

    for (const { id: stretchId } of STRETCHES) {
      if (prediction.stretches[stretchId] === expected.stretches[stretchId]) {
        perStretch[stretchId]++;
        matchingStatuses++;
      }
    }
    if (prediction.verdict === expected.verdict) matchingVerdicts++;
    if (prediction.verdict === "dont_go") firstWarning = Math.min(firstWarning, Date.parse(t));
  }

  const checkpointCount = golden.checkpoints.length || 1;
  for (const { id } of STRETCHES) perStretch[id] /= checkpointCount;
  const statusAccuracy = matchingStatuses / (checkpointCount * STRETCHES.length);
  const verdictAccuracy = matchingVerdicts / checkpointCount;
  const hoursToClosure = (Date.parse(golden.firstOfficialClosure.t) - firstWarning) / 3_600_000;
  const earlyWarningHours = firstWarning === Infinity ? null : Math.round(hoursToClosure * 10) / 10;
  const latencies = predictions.map(({ latencyMs }) => latencyMs).sort((a, b) => a - b);
  const p95LatencyMs = latencies[Math.ceil(latencies.length * 0.95) - 1] ?? 0;

  return {
    score: Math.round(100 * (0.5 * statusAccuracy + 0.5 * verdictAccuracy)),
    statusAccuracy,
    perStretch,
    verdictAccuracy,
    earlyWarningHours,
    p95LatencyMs,
  };
}
