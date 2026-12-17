import { readFileSync } from "node:fs";
import { setTimeout } from "node:timers/promises";
import { putStatus } from "../src/db";
import { fuse } from "../src/fuse";
import { replayInputAt } from "../src/replay";
import { REPLAY_FROM, REPLAY_ROUTE_ID, REPLAY_TO, toIstIso, type Golden } from "../src/shared";
import { verdict } from "../src/verdict";

if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is required");

const golden = JSON.parse(
  readFileSync(new URL("../../eval/golden-dec4-6.json", import.meta.url), "utf8"),
) as Golden;
const from = Date.parse(REPLAY_FROM);
const to = Date.parse(REPLAY_TO);
const times = new Set<string>();

for (let hour = from; hour < to; hour += 3_600_000) {
  times.add(toIstIso(new Date(hour)));
}
for (const { t } of golden.checkpoints) {
  const time = Date.parse(t);
  if (from <= time && time < to) times.add(toIstIso(new Date(time)));
}

for (const [index, t] of [...times].sort().entries()) {
  if (index > 0) await setTimeout(7_000);

  try {
    const input = replayInputAt(golden, t);
    const { output: { stretches }, model, latencyMs } = await fuse(input);
    const result = verdict(stretches, input.weather, t);
    await putStatus({
      routeId: REPLAY_ROUTE_ID,
      ts: t,
      stretches,
      weather: input.weather,
      ...result,
      model,
      latencyMs,
    });
    console.log(`${t} saved ${result.verdict} (${model}, ${latencyMs} ms)`);
  } catch (error) {
    console.error(`${t} failed: ${String(error).replace(/\s+/g, " ")}`);
  }
}
