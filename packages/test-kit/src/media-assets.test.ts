import { mediaAssets } from "@resoloop/db/schema/media-assets";
import { workspaces } from "@resoloop/db/schema/workspaces";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createTestDatabase } from "./database.ts";
import { makeMediaAsset, makeWorkspace } from "./factories.ts";

let testDatabase: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase.close());

test("an upload can start with a row that knows nothing about the file yet", async () => {
  const { db } = testDatabase;
  const workspace = await makeWorkspace(db);

  const [asset] = await db
    .insert(mediaAssets)
    .values({ workspaceId: workspace.id, kind: "video", storageKey: "a/1" })
    .returning();

  expect(asset).toMatchObject({
    status: "uploading",
    sizeBytes: null,
    durationMs: null,
  });
});

test.each([
  "sizeBytes",
  "width",
  "height",
  "codec",
  "contentHash",
  "durationMs",
])("a video is not ready without its %s", async (field) => {
  await expect(
    makeMediaAsset(testDatabase.db, { [field]: null }),
  ).rejects.toMatchObject({
    cause: { constraint: "media_assets_ready_is_complete" },
  });
});

test("a picture is ready without a length", async () => {
  const picture = await makeMediaAsset(testDatabase.db, {
    kind: "image",
    codec: "jpeg",
    durationMs: null,
  });

  expect(picture.status).toBe("ready");
});

test("a video may be bigger than 2 GB", async () => {
  const video = await makeMediaAsset(testDatabase.db, {
    sizeBytes: 3_000_000_000,
  });

  expect(video.sizeBytes).toBe(3_000_000_000);
});

test("two files are never in the same place", async () => {
  const { storageKey } = await makeMediaAsset(testDatabase.db);

  await expect(
    makeMediaAsset(testDatabase.db, { storageKey }),
  ).rejects.toMatchObject({
    cause: { constraint: "media_assets_storage_key_unique" },
  });
});

test.each([
  // TypeScript refuses the first two as well. Here we act as if somebody got around that.
  [{ kind: "song" as "video" }, "media_assets_kind_known"],
  [{ status: "fine" as "ready" }, "media_assets_status_known"],
  [{ sizeBytes: 0 }, "media_assets_more_than_zero"],
])("the database refuses %o", async (values, constraint) => {
  await expect(makeMediaAsset(testDatabase.db, values)).rejects.toMatchObject({
    cause: { constraint },
  });
});

test("a workspace that still has files cannot be deleted", async () => {
  const { db } = testDatabase;
  const { workspaceId } = await makeMediaAsset(db);

  await expect(
    db.delete(workspaces).where(eq(workspaces.id, workspaceId)),
  ).rejects.toMatchObject({
    cause: { constraint: "media_assets_workspace_id_workspaces_id_fk" },
  });
});
