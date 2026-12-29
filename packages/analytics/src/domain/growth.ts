import type { PostVariantId, WorkspaceId } from "@resoloop/core/ids";

// The domain: what the numbers mean. Nothing here knows about a database or a platform.

// One number of one post, such as the views of our launch video on Instagram.
export type Counter = {
  workspaceId: WorkspaceId;
  postVariantId: PostVariantId;
  metric: "views" | "likes" | "comments";
};

// What the platform said when we looked: the total so far. It is null when the platform answered without a
// number. That is not a 0: we do not know the total, and 0 would say that nobody saw the post.
export type Reading = { measuredAt: Date; total: number | null };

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
// - The platform gave no number: the same as a missed look. JavaScript would count null as 0 here, and say
//   that 4,229 views went away that day, and 4,632 new ones came on the next.
// - The total went down: "added" is below zero. It happens when a platform takes fake views away, or
//   somebody takes a like back. With a 0 here, the steps would not add up to the total anymore.
// - The first reading gives no step, because there is nothing before it. A post that is already a year
//   old when we first look did not get all its views today.
export function growthBetween(readings: Reading[]): Growth[] {
  const steps: Growth[] = [];
  let before: { measuredAt: Date; total: number } | undefined;

  for (const { measuredAt, total } of readings) {
    if (total === null) continue;
    if (before) {
      steps.push({
        from: before.measuredAt,
        to: measuredAt,
        added: total - before.total,
      });
    }
    before = { measuredAt, total };
  }
  return steps;
}
