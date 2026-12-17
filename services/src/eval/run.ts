// Eval entry point: `pnpm eval`.
// Exits 1 if the score is below EVAL_MIN_SCORE (default 0).
import { readFileSync } from "node:fs";
import { fuse } from "../fuse";
import { replayInputAt } from "../replay";
import { STRETCHES, type Golden } from "../shared";
import { verdict } from "../verdict";
import { score, type Prediction } from "./score";

const golden = JSON.parse(
  readFileSync(new URL("../../../eval/golden-dec4-6.json", import.meta.url), "utf8"),
) as Golden;

let evalScore = 0;
if (!process.env.GEMINI_API_KEY && !process.env.GROQ_API_KEY) {
  console.log("eval skipped: no GEMINI_API_KEY or GROQ_API_KEY");
} else {
  const predictions: Prediction[] = [];
  for (const { id, t, expected } of golden.checkpoints) {
    const input = replayInputAt(golden, t);
    const result = await fuse(input).catch(() => null);
    const stretches = Object.fromEntries(
      result?.output.stretches.map(({ id, status }) => [id, status])
      ?? STRETCHES.map(({ id }) => [id, "unknown"]),
    ) as Prediction["stretches"];
    const predictedVerdict = result ? verdict(result.output.stretches, input.weather, t).verdict : "go";
    predictions.push({ checkpointId: id, stretches, verdict: predictedVerdict, latencyMs: result?.latencyMs ?? 0 });

    const differences = STRETCHES.filter(({ id: stretchId }) => expected.stretches[stretchId] !== stretches[stretchId])
      .map(({ id: stretchId }) => `${stretchId} ${expected.stretches[stretchId]}/${stretches[stretchId]}`);
    console.log(`${id} ${t} verdict expected/got: ${expected.verdict}/${predictedVerdict}; stretch differences: ${differences.join(", ") || "none"}`);
  }

  const report = score(golden, predictions);
  console.log(JSON.stringify(report, null, 2));
  evalScore = report.score;
}

const min = Number(process.env.EVAL_MIN_SCORE ?? 0);
if (evalScore < min) {
  console.log(`score ${evalScore} is below EVAL_MIN_SCORE ${min}`);
  process.exitCode = 1;
}
console.log(`EVAL_SCORE=${evalScore}`);
