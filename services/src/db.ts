// DynamoDB access for the two tables. Schemas: ARCHITECTURE.md.
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, QueryCommand, BatchWriteCommand } from "@aws-sdk/lib-dynamodb";
import type { SignalEvent, StatusItem } from "./shared";

export const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});
export const EVENTS_TABLE = process.env.EVENTS_TABLE ?? "snowline-events";
export const STATUS_TABLE = process.env.STATUS_TABLE ?? "snowline-status";

export async function putEvents(events: SignalEvent[]): Promise<void> {
  for (let i = 0; i < events.length; i += 25) {
    const batch = events.slice(i, i + 25).map((Item) => ({ PutRequest: { Item } }));
    await doc.send(new BatchWriteCommand({ RequestItems: { [EVENTS_TABLE]: batch } }));
  }
}

// Events with from <= ts <= to, oldest first. Single page: fine for one route over 24 h.
export async function queryEvents(routeId: string, from: string, to: string): Promise<SignalEvent[]> {
  const res = await doc.send(
    new QueryCommand({
      TableName: EVENTS_TABLE,
      KeyConditionExpression: "routeId = :r AND sk BETWEEN :from AND :to",
      ExpressionAttributeValues: { ":r": routeId, ":from": from, ":to": `${to}~` },
    }),
  );
  return (res.Items ?? []) as SignalEvent[];
}

export async function putStatus(item: StatusItem): Promise<void> {
  await doc.send(new PutCommand({ TableName: STATUS_TABLE, Item: item }));
}

// Newest status item with ts <= atOrBefore (default: newest of all), or null.
export async function latestStatus(routeId: string, atOrBefore?: string): Promise<StatusItem | null> {
  const res = await doc.send(
    new QueryCommand({
      TableName: STATUS_TABLE,
      KeyConditionExpression: atOrBefore ? "routeId = :r AND ts <= :t" : "routeId = :r",
      ExpressionAttributeValues: atOrBefore ? { ":r": routeId, ":t": atOrBefore } : { ":r": routeId },
      ScanIndexForward: false,
      Limit: 1,
    }),
  );
  return (res.Items?.[0] as StatusItem | undefined) ?? null;
}
