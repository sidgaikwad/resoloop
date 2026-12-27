import { postVariants } from "@resoloop/db/schema/post-variants";
import { posts } from "@resoloop/db/schema/posts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createTestDatabase } from "./database.ts";
import {
  makeMediaAsset,
  makePost,
  makePostVariant,
  makeSocialAccount,
} from "./factories.ts";

let testDatabase: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase.close());

const posted = { status: "posted", postedAt: new Date() } as const;

test("trying X again does not touch Instagram and YouTube", async () => {
  const { db } = testDatabase;
  const { id: postId, workspaceId } = await makePost(db);
  const variant = async (
    platform: "instagram" | "youtube" | "x",
    values: Parameters<typeof makePostVariant>[1],
  ) => {
    const account = await makeSocialAccount(db, { workspaceId, platform });
    return makePostVariant(db, {
      workspaceId,
      postId,
      socialAccountId: account.id,
      ...values,
    });
  };
  const instagram = await variant("instagram", {
    ...posted,
    platformPostId: "1",
  });
  const youtube = await variant("youtube", { ...posted, platformPostId: "2" });
  const x = await variant("x", { status: "failed" });

  await db
    .update(postVariants)
    .set({ ...posted, platformPostId: "3" })
    .where(
      and(eq(postVariants.postId, postId), eq(postVariants.status, "failed")),
    );

  const after = await db
    .select()
    .from(postVariants)
    .where(eq(postVariants.postId, postId))
    .orderBy(postVariants.id);
  expect(after).toEqual([
    instagram,
    youtube,
    { ...x, ...posted, platformPostId: "3" },
  ]);
});

test("a new variant is a draft, and may still have no video", async () => {
  expect(await makePostVariant(testDatabase.db)).toMatchObject({
    status: "draft",
    mediaAssetId: null,
    platformPostId: null,
    postedAt: null,
  });
});

test("the same idea does not go to the same account twice", async () => {
  const { db } = testDatabase;
  const { workspaceId, postId, socialAccountId } = await makePostVariant(db);

  await expect(
    makePostVariant(db, { workspaceId, postId, socialAccountId }),
  ).rejects.toMatchObject({
    cause: { constraint: "post_variants_once_per_account" },
  });
});

test("one post on Instagram is not two rows", async () => {
  const { db } = testDatabase;
  const first = await makePostVariant(db, { ...posted, platformPostId: "17" });
  const { workspaceId, socialAccountId } = first;

  await expect(
    makePostVariant(db, {
      ...posted,
      workspaceId,
      socialAccountId,
      platformPostId: "17",
    }),
  ).rejects.toMatchObject({
    cause: { constraint: "post_variants_platform_post_once" },
  });
});

// Each of these belongs to another workspace than the variant does.
test.each([
  [
    "post",
    async () => ({ postId: (await makePost(testDatabase.db)).id }),
    "post_variants_post_of_this_workspace",
  ],
  [
    "account",
    async () => ({
      socialAccountId: (await makeSocialAccount(testDatabase.db)).id,
    }),
    "post_variants_account_of_this_workspace",
  ],
  [
    "video",
    async () => ({ mediaAssetId: (await makeMediaAsset(testDatabase.db)).id }),
    "post_variants_media_of_this_workspace",
  ],
])(
  "a variant cannot use the %s of another workspace",
  async (_, someoneElses, constraint) => {
    await expect(
      makePostVariant(testDatabase.db, await someoneElses()),
    ).rejects.toMatchObject({ cause: { constraint } });
  },
);

test("a variant can use a video of its own workspace", async () => {
  const { db } = testDatabase;
  const { id: mediaAssetId, workspaceId } = await makeMediaAsset(db);

  const variant = await makePostVariant(db, { workspaceId, mediaAssetId });

  expect(variant.mediaAssetId).toBe(mediaAssetId);
});

test.each([
  [{ ...posted }, "post_variants_posted_is_complete"],
  [
    { status: "posted", platformPostId: "18" } as const,
    "post_variants_posted_is_complete",
  ],
  // TypeScript refuses this one as well. Here we act as if somebody got around that.
  [{ status: "fine" as "posted" }, "post_variants_status_known"],
])("the database refuses a variant with %o", async (values, constraint) => {
  await expect(makePostVariant(testDatabase.db, values)).rejects.toMatchObject({
    cause: { constraint },
  });
});

test("the database refuses a post without an idea", async () => {
  await expect(makePost(testDatabase.db, { idea: " " })).rejects.toMatchObject({
    cause: { constraint: "posts_idea_not_empty" },
  });
});

test("a post that still has variants cannot be deleted", async () => {
  const { db } = testDatabase;
  const { postId } = await makePostVariant(db);

  await expect(
    db.delete(posts).where(eq(posts.id, postId)),
  ).rejects.toMatchObject({
    cause: { constraint: "post_variants_post_of_this_workspace" },
  });
});
