// S-305: SNS alert when the route verdict gets worse. See specs/S-305.md.
import { PublishCommand, SNSClient } from "@aws-sdk/client-sns";
import { ROUTE_ID, STRETCHES, type StatusItem } from "./shared";

const rank = { go: 0, go_4x4: 1, dont_go: 2 };

// Publish to ALERT_TOPIC_ARN if next.verdict is worse than prev.verdict. Returns true if sent.
export async function maybeAlert(prev: StatusItem | null, next: StatusItem): Promise<boolean> {
  if (next.routeId !== ROUTE_ID || !prev || rank[next.verdict] <= rank[prev.verdict]) {
    return false;
  }

  const topicArn = process.env.ALERT_TOPIC_ARN?.trim();
  if (!topicArn) {
    console.warn("Route alert skipped: ALERT_TOPIC_ARN is empty");
    return false;
  }

  try {
    const label = next.verdict === "dont_go" ? "Don't go" : "Go with 4x4";
    const stretchLines = next.stretches.map(({ id, status }) => {
      const name = STRETCHES.find((stretch) => stretch.id === id)?.name ?? id;
      return `${name}: ${status}`;
    });
    const client = new SNSClient({ region: topicArn.split(":")[3] });
    await client.send(new PublishCommand({
      TopicArn: topicArn,
      Subject: `Snowline: Manali to Sissu is now ${label}`,
      Message: [next.reason, ...stretchLines, `As of ${next.ts}`].join("\n"),
    }));
    return true;
  } catch (error) {
    console.error("Route alert publish failed", error);
    return false;
  }
}
