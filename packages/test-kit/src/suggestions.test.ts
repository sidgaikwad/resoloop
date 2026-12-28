import { randomUUID } from "node:crypto";
import type { PostVariantId } from "@resoloop/core/ids";
import { metricSnapshots } from "@resoloop/db/schema/metric-snapshots";
import { postVariants } from "@resoloop/db/schema/post-variants";
import { posts } from "@resoloop/db/schema/posts";
import { suggestionEvidence } from "@resoloop/db/schema/suggestion-evidence";
import { suggestions } from "@resoloop/db/schema/suggestions";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createTestDatabase } from "./database.ts";
import {
  makeMetricSnapshot,
  makePost,
  makePostVariant,
  makeSocialAccount,
  makeSuggestion,
  makeWorkspace,
} from "./factories.ts";

let testDatabase: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase.close());

const answeredAt = new Date("2026-12-28T09:05:00Z");

test("a suggestion says which posts it is based on", async () => {
  const { db } = testDatabase;
  const { workspaceId, postVariantId: post1 } = await makeMetricSnapshot(db);
  const { postVariantId: post90 } = await makeMetricSnapshot(db, {
    workspaceId,
  });

  const { id } = await makeSuggestion(db, {
    workspaceId,
    evidence: [post1, post90],
  });

  const evidence = await db
    .select({ postVariantId: suggestionEvidence.postVariantId })
    .from(suggestionEvidence)
    .where(eq(suggestionEvidence.suggestionId, id))
    .orderBy(suggestionEvidence.postVariantId);
  expect(evidence).toEqual([
    { postVariantId: post1 },
    { postVariantId: post90 },
  ]);
});

// When the evidence is refused, the suggestion must not stay behind alone.
test.each([
  ["no post at all", async () => [], "suggestions_have_evidence"],
  [
    "a post that does not exist",
    async () => [randomUUID() as PostVariantId],
    "suggestion_evidence_variant_of_this_workspace",
  ],
  [
    "a post of another workspace",
    async () => [(await makePostVariant(testDatabase.db)).id],
    "suggestion_evidence_variant_of_this_workspace",
  ],
])("a suggestion based on %s is not saved", async (_, evidence, constraint) => {
  const { db } = testDatabase;
  const { id: workspaceId } = await makeWorkspace(db);

  await expect(
    makeSuggestion(db, { workspaceId, evidence: await evidence() }),
  ).rejects.toMatchObject({ cause: { constraint } });

  expect(
    await db
      .select()
      .from(suggestions)
      .where(eq(suggestions.workspaceId, workspaceId)),
  ).toEqual([]);
});

test("a new suggestion waits for an answer", async () => {
  expect(await makeSuggestion(testDatabase.db)).toMatchObject({
    status: "open",
    rejectReason: null,
    answeredAt: null,
  });
});

test("from a suggestion we find the views of the post it became", async () => {
  const { db } = testDatabase;
  const { id: suggestionId, workspaceId } = await makeSuggestion(db, {
    idea: "Post about your launch again",
    status: "accepted",
    answeredAt,
  });
  // Ana changed the words. That is her post, and our suggestion stays as it was.
  const { id: postId } = await makePost(db, {
    workspaceId,
    suggestionId,
    idea: "Our launch, one week later",
  });
  const { id: postVariantId } = await makePostVariant(db, {
    workspaceId,
    postId,
  });
  await makeMetricSnapshot(db, { workspaceId, postVariantId, value: 2_000 });

  const results = await db
    .select({
      suggested: suggestions.idea,
      posted: posts.idea,
      views: metricSnapshots.value,
    })
    .from(suggestions)
    .innerJoin(posts, eq(posts.suggestionId, suggestions.id))
    .innerJoin(postVariants, eq(postVariants.postId, posts.id))
    .innerJoin(
      metricSnapshots,
      eq(metricSnapshots.postVariantId, postVariants.id),
    )
    .where(eq(suggestions.id, suggestionId));
  expect(results).toEqual([
    {
      suggested: "Post about your launch again",
      posted: "Our launch, one week later",
      views: 2_000,
    },
  ]);
});

test("a post cannot come from a suggestion of another workspace", async () => {
  const { db } = testDatabase;
  const { id: suggestionId } = await makeSuggestion(db);

  await expect(makePost(db, { suggestionId })).rejects.toMatchObject({
    cause: { constraint: "posts_suggestion_of_this_workspace" },
  });
});

test("a suggestion cannot be for the account of another workspace", async () => {
  const { db } = testDatabase;
  const { id: socialAccountId } = await makeSocialAccount(db);

  await expect(makeSuggestion(db, { socialAccountId })).rejects.toMatchObject({
    cause: { constraint: "suggestions_account_of_this_workspace" },
  });
});

test("a no is saved with its reason", async () => {
  const no = {
    status: "rejected",
    rejectReason: "No time this week.",
    answeredAt,
  } as const;

  expect(await makeSuggestion(testDatabase.db, no)).toMatchObject(no);
});

test.each([
  [{ idea: " " }, "suggestions_idea_not_empty"],
  [{ reason: " " }, "suggestions_reason_not_empty"],
  [{ status: "accepted" } as const, "suggestions_answer_has_a_time"],
  [{ answeredAt }, "suggestions_answer_has_a_time"],
  [{ status: "rejected", answeredAt } as const, "suggestions_no_has_a_reason"],
  [
    { status: "rejected", rejectReason: " ", answeredAt } as const,
    "suggestions_no_has_a_reason",
  ],
  [
    { status: "accepted", rejectReason: "No time.", answeredAt } as const,
    "suggestions_no_has_a_reason",
  ],
  // TypeScript refuses these two as well. Here we act as if somebody got around that.
  [{ confidence: "87%" as "high" }, "suggestions_confidence_known"],
  [{ status: "maybe" as "accepted", answeredAt }, "suggestions_status_known"],
])("the database refuses a suggestion with %o", async (values, constraint) => {
  await expect(makeSuggestion(testDatabase.db, values)).rejects.toMatchObject({
    cause: { constraint },
  });
});
