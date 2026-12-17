import { createHash } from "node:crypto";
import { GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { doc, EVENTS_TABLE } from "./db";
import { ROUTE_ID, toIstIso, type SignalEvent } from "./shared";

const url = "https://hplahaulspiti.nic.in/road-status/";
const stateKey = { routeId: ROUTE_ID, sk: "state#roads" };

function cellText(html: string): string {
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").replace(/\s+/g, " ").trim();
}

export function parseRoadTable(html: string): { corridor: string; status: string }[] {
  const roads: { corridor: string; status: string }[] = [];
  for (const [, row] of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)];
    if (cells.length !== 2) continue;

    const corridor = cellText(cells[0][1]);
    const status = cellText(cells[1][1]);
    if (corridor && status) roads.push({ corridor, status });
  }
  return roads;
}

export async function pollRoads(now: Date): Promise<SignalEvent | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Lahaul-Spiti returned HTTP ${response.status}`);

    const roads = parseRoadTable(await response.text());
    if (roads.length === 0) throw new Error("Lahaul-Spiti road table has no rows");

    const text = roads.map(({ corridor, status }) => `${corridor}: ${status}`).join("; ");
    const hash = createHash("sha256").update(text).digest("hex");
    const { Item } = await doc.send(new GetCommand({
      TableName: EVENTS_TABLE,
      Key: stateKey,
      ConsistentRead: true,
    }));
    if (Item?.hash === hash) return null;

    const ts = toIstIso(now);
    const event: SignalEvent = {
      routeId: ROUTE_ID,
      ts,
      sk: `${ts}#roads#${hash.slice(0, 8)}`,
      source: "roads",
      text: `Lahaul-Spiti road status: ${text}`,
      url,
    };
    await doc.send(new PutCommand({ TableName: EVENTS_TABLE, Item: event }));
    await doc.send(new PutCommand({ TableName: EVENTS_TABLE, Item: { ...stateKey, hash, text } }));
    return event;
  } catch (error) {
    console.error("Road poll failed", error);
    return null;
  }
}
