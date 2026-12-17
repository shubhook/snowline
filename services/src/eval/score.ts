// S-105: score predictions against the golden timeline. See specs/S-105.md.
import type { Golden, Status, StretchId, Verdict } from "../shared";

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
  void golden;
  void predictions;
  throw new Error("not implemented: S-105");
}
