import { writeFile } from "node:fs/promises";
import { STRETCHES } from "../src/shared";

const archiveUrl = "https://archive-api.open-meteo.com/v1/archive?"
  + `latitude=${STRETCHES.map(({ lat }) => lat).join(",")}&longitude=${STRETCHES.map(({ lon }) => lon).join(",")}`
  + "&start_date=2026-12-03&end_date=2026-12-07&hourly=snowfall,temperature_2m&timezone=Asia/Kolkata";

const response = await fetch(archiveUrl);
if (!response.ok) {
  throw new Error(`Open-Meteo archive returned HTTP ${response.status}: ${await response.text()}`);
}

const locations: unknown = await response.json();
if (!Array.isArray(locations) || locations.length !== STRETCHES.length) {
  throw new Error("Expected one Open-Meteo archive location per stretch");
}

// Group the hourly array entries into half-day rows for a smaller diff.
const json = JSON.stringify(locations, null, 2).replace(
  /^ {8}\S.*(?:\n {8}\S.*){1,11}/gm,
  (row) => row.replaceAll("\n        ", " "),
);
await writeFile(new URL("../../eval/replay-weather.json", import.meta.url), json + "\n");
