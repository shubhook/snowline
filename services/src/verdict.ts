// S-202: deterministic verdict rules. See specs/S-202.md.
import { STRETCHES } from "./shared";
import type { FuseInput, StretchId, StretchStatus, VerdictResult } from "./shared";

export const HEAVY_SNOW_6H_CM = 5;
export const SNOW_24H_CM = 5;
export const SNOW_PAST_24H_CM = 5;
export const ETA_TO_TUNNEL_MIN = 60;
export const CUTOFF_HOUR = 16;

const IST_OFFSET_MIN = 330;
const MAX_REASON_LENGTH = 90;

function stretchName(id: StretchId): string {
  return STRETCHES.find((stretch) => stretch.id === id)?.name ?? id;
}

function shortReason(reason: string): string {
  return reason.length > MAX_REASON_LENGTH
    ? `${reason.slice(0, MAX_REASON_LENGTH - 1).trimEnd()}…`
    : reason;
}

export function verdict(
  stretches: StretchStatus[],
  weather: FuseInput["weather"],
  departAt: string,
): VerdictResult {
  for (const { id, name } of STRETCHES) {
    const closed = stretches.find((stretch) => stretch.id === id && stretch.status === "closed");
    if (closed) {
      const reason = `${name} closed: ${closed.reason.replace(/\s+/g, " ").trim()}`;
      return {
        verdict: "dont_go",
        reason: shortReason(reason),
      };
    }
  }

  let heaviestSnow: FuseInput["weather"][number] | undefined;
  for (const reading of weather) {
    if (!heaviestSnow || reading.snowfallNext6hCm > heaviestSnow.snowfallNext6hCm) {
      heaviestSnow = reading;
    }
  }
  if (heaviestSnow && heaviestSnow.snowfallNext6hCm >= HEAVY_SNOW_6H_CM) {
    const { stretchId, snowfallNext6hCm } = heaviestSnow;
    const reason = `Heavy snow expected at ${stretchName(stretchId)}: ${snowfallNext6hCm} cm in the next 6 h.`;
    return {
      verdict: "dont_go",
      reason: shortReason(reason),
    };
  }

  const fourByFour = stretches.find((stretch) => stretch.status === "4x4_only")?.id
    ?? weather.find((reading) => reading.snowfallNext24hCm >= SNOW_24H_CM
      || reading.snowfallPast24hCm >= SNOW_PAST_24H_CM)?.stretchId;
  if (fourByFour) {
    const arrivalIstHour = new Date(
      Date.parse(departAt) + (ETA_TO_TUNNEL_MIN + IST_OFFSET_MIN) * 60_000,
    ).getUTCHours();
    if (arrivalIstHour >= CUTOFF_HOUR) {
      const cutoff = `${CUTOFF_HOUR % 12 || 12} ${CUTOFF_HOUR < 12 ? "am" : "pm"}`;
      return {
        verdict: "dont_go",
        reason: `Too late: 4x4 entry at Atal Tunnel South Portal closes at ${cutoff}.`,
      };
    }
    return {
      verdict: "go_4x4",
      reason: `4x4 only at ${stretchName(fourByFour)}. Go early, back before dark.`,
    };
  }

  const unknown = stretches.find((stretch) => stretch.status === "unknown");
  if (unknown) {
    return {
      verdict: "go_4x4",
      reason: `No recent report for ${stretchName(unknown.id)}. Carry chains.`,
    };
  }

  return { verdict: "go", reason: "All 5 stretches open, no snow expected." };
}
