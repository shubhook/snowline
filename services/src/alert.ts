// S-305: SNS alert when the route verdict gets worse. See specs/S-305.md.
import type { StatusItem } from "./shared";

// Publish to ALERT_TOPIC_ARN if next.verdict is worse than prev.verdict. Returns true if sent.
export async function maybeAlert(prev: StatusItem | null, next: StatusItem): Promise<boolean> {
  void prev;
  void next;
  throw new Error("not implemented: S-305");
}
