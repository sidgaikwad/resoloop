import type { PostVariantId, WorkspaceId } from "@resoloop/core/ids";

// The domain: what the numbers mean. Nothing here knows about a database or a platform.

// One number of one post, such as the views of our launch video on Instagram.
export type Counter = {
  workspaceId: WorkspaceId;
  postVariantId: PostVariantId;
  metric: "views" | "likes" | "comments";
};

// What the platform said when we looked: the total so far.
export type Reading = { measuredAt: Date; total: number };

// What this topic needs from the outside.
export type ReadingStore = {
  // Everything we ever read from this counter, the oldest first.
  readings(counter: Counter): Promise<Reading[]>;
};

// What came between two looks.
type Growth = { from: Date; to: Date; added: number };

// A platform says "3,809 views", and never "699 new ones". So we take the total before away from it.
//
// - We missed a look: the next step is longer, and nothing is lost. We know that 1,865 views came in two
//   days, and not how many came on each day. So a step says from when to when, and we do not guess.
// - The total went down: "added" is below zero. It happens when a platform takes fake views away, or
//   somebody takes a like back. With a 0 here, the steps would not add up to the total anymore.
// - The first reading gives no step, because there is nothing before it. A post that is already a year
//   old when we first look did not get all its views today.
export function growthBetween(readings: Reading[]): Growth[] {
  const steps: Growth[] = [];
  let before: Reading | undefined;

  for (const now of readings) {
    if (before) {
      steps.push({
        from: before.measuredAt,
        to: now.measuredAt,
        added: now.total - before.total,
      });
    }
    before = now;
  }
  return steps;
}
