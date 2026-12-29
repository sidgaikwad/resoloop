import { randomUUID } from "node:crypto";
import type { PostVariantId, WorkspaceId } from "@resoloop/core/ids";
import type { Database } from "@resoloop/db/client";
import { mediaAssets } from "@resoloop/db/schema/media-assets";
import { memberships } from "@resoloop/db/schema/memberships";
import { metricDayReports } from "@resoloop/db/schema/metric-day-reports";
import { metricSnapshots } from "@resoloop/db/schema/metric-snapshots";
import { people } from "@resoloop/db/schema/people";
import { postVariants } from "@resoloop/db/schema/post-variants";
import { posts } from "@resoloop/db/schema/posts";
import { socialAccounts } from "@resoloop/db/schema/social-accounts";
import { suggestionEvidence } from "@resoloop/db/schema/suggestion-evidence";
import { suggestions } from "@resoloop/db/schema/suggestions";
import { workspaces } from "@resoloop/db/schema/workspaces";

// Saves a workspace in one line. Pass only the values your test cares about:
//
//   const workspace = await makeWorkspace(db, { name: "Acme" });
export async function makeWorkspace(
  db: Database,
  values: Partial<typeof workspaces.$inferInsert> = {},
) {
  const [workspace] = await db
    .insert(workspaces)
    .values({ name: "Test workspace", ...values })
    .returning();

  if (!workspace)
    throw new Error("The database did not return the new workspace.");
  return workspace;
}

export async function makePerson(
  db: Database,
  values: Partial<typeof people.$inferInsert> = {},
) {
  const [person] = await db
    .insert(people)
    .values({ name: "Test person", ...values })
    .returning();

  if (!person) throw new Error("The database did not return the new person.");
  return person;
}

// Puts a person into a workspace. It makes the ones you do not pass:
//
//   await makeMembership(db, { role: "viewer" });
//   await makeMembership(db, { personId: ben.id, role: "owner" });
export async function makeMembership(
  db: Database,
  values: Partial<typeof memberships.$inferInsert> = {},
) {
  const [membership] = await db
    .insert(memberships)
    .values({
      workspaceId: values.workspaceId ?? (await makeWorkspace(db)).id,
      personId: values.personId ?? (await makePerson(db)).id,
      role: "editor",
      ...values,
    })
    .returning();

  if (!membership)
    throw new Error("The database did not return the new membership.");
  return membership;
}

// Connects a pretend Instagram account. Each one gets another number, as on the real Instagram.
let accounts = 0;

export async function makeSocialAccount(
  db: Database,
  values: Partial<typeof socialAccounts.$inferInsert> = {},
) {
  accounts++;
  const [account] = await db
    .insert(socialAccounts)
    .values({
      workspaceId: values.workspaceId ?? (await makeWorkspace(db)).id,
      platform: "instagram",
      platformUserId: `test-account-${accounts}`,
      handle: "test.account",
      scopes: [],
      ...values,
    })
    .returning();

  if (!account) throw new Error("The database did not return the new account.");
  return account;
}

// A video of 45 seconds that is ready to post. There is only the row, and no file in the storage.
export async function makeMediaAsset(
  db: Database,
  values: Partial<typeof mediaAssets.$inferInsert> = {},
) {
  const [asset] = await db
    .insert(mediaAssets)
    .values({
      workspaceId: values.workspaceId ?? (await makeWorkspace(db)).id,
      kind: "video",
      storageKey: `test/${randomUUID()}`,
      status: "ready",
      sizeBytes: 12_000_000,
      width: 1080,
      height: 1920,
      codec: "h264",
      contentHash: "test-hash",
      durationMs: 45_000,
      ...values,
    })
    .returning();

  if (!asset) throw new Error("The database did not return the new file.");
  return asset;
}

// Only the idea. It goes nowhere until it has a variant.
export async function makePost(
  db: Database,
  values: Partial<typeof posts.$inferInsert> = {},
) {
  const [post] = await db
    .insert(posts)
    .values({
      workspaceId: values.workspaceId ?? (await makeWorkspace(db)).id,
      idea: "Test idea",
      ...values,
    })
    .returning();

  if (!post) throw new Error("The database did not return the new post.");
  return post;
}

// A draft for an Instagram account. It makes the post and the account you do not pass, in the
// same workspace. When you do pass one, pass its workspace too:
//
//   const { id: postId, workspaceId } = await makePost(db);
//   await makePostVariant(db, { workspaceId, postId });
export async function makePostVariant(
  db: Database,
  values: Partial<typeof postVariants.$inferInsert> = {},
) {
  const workspaceId = values.workspaceId ?? (await makeWorkspace(db)).id;
  const [variant] = await db
    .insert(postVariants)
    .values({
      workspaceId,
      postId: values.postId ?? (await makePost(db, { workspaceId })).id,
      socialAccountId:
        values.socialAccountId ??
        (await makeSocialAccount(db, { workspaceId })).id,
      caption: "Test caption",
      ...values,
    })
    .returning();

  if (!variant) throw new Error("The database did not return the new variant.");
  return variant;
}

// A variant that is posted already, so there is something to count.
async function makePostedVariant(db: Database, workspaceId: WorkspaceId) {
  return makePostVariant(db, {
    workspaceId,
    status: "posted",
    platformPostId: `test/${randomUUID()}`,
    postedAt: new Date("2026-12-26T18:00:00Z"),
  });
}

// 100 views, counted one day after posting. It makes a variant that is posted already. When you pass
// one yourself, pass its workspace too.
export async function makeMetricSnapshot(
  db: Database,
  values: Partial<typeof metricSnapshots.$inferInsert> = {},
) {
  const workspaceId = values.workspaceId ?? (await makeWorkspace(db)).id;
  const postVariantId =
    values.postVariantId ?? (await makePostedVariant(db, workspaceId)).id;
  const [snapshot] = await db
    .insert(metricSnapshots)
    .values({
      workspaceId,
      postVariantId,
      metric: "views",
      value: 100,
      measuredAt: new Date("2026-12-27T18:00:00Z"),
      platformDay: "2026-12-27",
      ...values,
    })
    .returning();

  if (!snapshot) throw new Error("The database did not return the new count.");
  return snapshot;
}

// "27 December had 100 views", and the platform said so three days later. When you pass a variant, pass
// its workspace too.
export async function makeMetricDayReport(
  db: Database,
  values: Partial<typeof metricDayReports.$inferInsert> = {},
) {
  const workspaceId = values.workspaceId ?? (await makeWorkspace(db)).id;
  const [report] = await db
    .insert(metricDayReports)
    .values({
      workspaceId,
      postVariantId:
        values.postVariantId ?? (await makePostedVariant(db, workspaceId)).id,
      metric: "views",
      platformDay: "2026-12-27",
      value: 100,
      measuredAt: new Date("2026-12-30T18:00:00Z"),
      ...values,
    })
    .returning();

  if (!report) throw new Error("The database did not return the new report.");
  return report;
}

// Nobody answered it yet. It is based on one post with 100 views, which it makes too. Pass other posts
// with "evidence", and their workspace:
//
//   const { postVariantId, workspaceId } = await makeMetricSnapshot(db, { value: 2260 });
//   await makeSuggestion(db, { workspaceId, evidence: [postVariantId] });
export async function makeSuggestion(
  db: Database,
  {
    evidence,
    ...values
  }: Partial<typeof suggestions.$inferInsert> & {
    evidence?: PostVariantId[];
  } = {},
) {
  const workspaceId = values.workspaceId ?? (await makeWorkspace(db)).id;
  const socialAccountId =
    values.socialAccountId ?? (await makeSocialAccount(db, { workspaceId })).id;
  const postVariantIds = evidence ?? [
    (await makeMetricSnapshot(db, { workspaceId })).postVariantId,
  ];

  // Both or nothing. Postgres refuses a suggestion that has no evidence when the transaction ends.
  return db.transaction(async (tx) => {
    const [suggestion] = await tx
      .insert(suggestions)
      .values({
        workspaceId,
        socialAccountId,
        idea: "Test idea",
        reason: "Test reason",
        confidence: "low",
        ...values,
      })
      .returning();
    if (!suggestion)
      throw new Error("The database did not return the new suggestion.");

    if (postVariantIds.length > 0)
      await tx.insert(suggestionEvidence).values(
        postVariantIds.map((postVariantId) => ({
          workspaceId,
          suggestionId: suggestion.id,
          postVariantId,
        })),
      );
    return suggestion;
  });
}
