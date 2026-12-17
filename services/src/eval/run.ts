// Eval entry point: `pnpm eval`. Stub until S-105: prints score 0.
// Exits 1 if the score is below EVAL_MIN_SCORE (default 0).
import { readFileSync } from "node:fs";
import type { Golden } from "../shared";

const golden = JSON.parse(
  readFileSync(new URL("../../../eval/golden-dec4-6.json", import.meta.url), "utf8"),
) as Golden;

const score = 0;
console.log(`golden: ${golden.checkpoints.length} checkpoints, ${golden.signals.length} signals`);
console.log("eval harness not implemented (S-105)");
console.log(`EVAL_SCORE=${score}`);

const min = Number(process.env.EVAL_MIN_SCORE ?? 0);
if (score < min) {
  console.error(`score ${score} is below EVAL_MIN_SCORE ${min}`);
  process.exit(1);
}
