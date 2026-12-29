import { metricSnapshots } from "@resoloop/db/schema/metric-snapshots";
import { postVariants } from "@resoloop/db/schema/post-variants";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createTestDatabase } from "./database.ts";
import { makeMetricSnapshot, makePostVariant } from "./factories.ts";

let testDatabase: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase.close());

const TUESDAY = new Date("2026-12-29T18:00:00Z");

test("a new count leaves the old one where it is", async () => {
  const { db } = testDatabase;
  const monday = await makeMetricSnapshot(db, { value: 100 });
  const { workspaceId, postVariantId } = monday;
  const tuesday = await makeMetricSnapshot(db, {
    workspaceId,
    postVariantId,
    value: 400,
    measuredAt: TUESDAY,
  });

  const counts = await db
    .select()
    .from(metricSnapshots)
    .where(eq(metricSnapshots.postVariantId, postVariantId))
    .orderBy(metricSnapshots.measuredAt);
  expect(counts).toEqual([monday, tuesday]);
});

test("a count cannot be changed", async () => {
  const { db } = testDatabase;
  const { postVariantId } = await makeMetricSnapshot(db);

  await expect(
    db
      .update(metricSnapshots)
      .set({ value: 1_000_000 })
      .where(eq(metricSnapshots.postVariantId, postVariantId)),
  ).rejects.toMatchObject({
    cause: { constraint: "metric_snapshots_only_add" },
  });
});

test("the counts of a customer who leaves can be deleted", async () => {
  const { db } = testDatabase;
  const { postVariantId } = await makeMetricSnapshot(db);
  const mine = eq(metricSnapshots.postVariantId, postVariantId);

  await db.delete(metricSnapshots).where(mine);

  expect(await db.select().from(metricSnapshots).where(mine)).toEqual([]);
});

test("a job that runs twice adds the same count only once", async () => {
  const { db } = testDatabase;
  const count = await makeMetricSnapshot(db);

  await db.insert(metricSnapshots).values(count).onConflictDoNothing();

  expect(
    await db
      .select()
      .from(metricSnapshots)
      .where(eq(metricSnapshots.postVariantId, count.postVariantId)),
  ).toEqual([count]);
});

test("views and likes can be counted in the same moment", async () => {
  const { db } = testDatabase;
  const { workspaceId, postVariantId } = await makeMetricSnapshot(db);

  const likes = await makeMetricSnapshot(db, {
    workspaceId,
    postVariantId,
    metric: "likes",
  });

  expect(likes.metric).toBe("likes");
});

test("a video may have more views than an integer can hold", async () => {
  const { value } = await makeMetricSnapshot(testDatabase.db, {
    value: 3_000_000_000,
  });

  expect(value).toBe(3_000_000_000);
});

test("no number stays empty, and a real 0 stays 0", async () => {
  const { db } = testDatabase;
  const { workspaceId, postVariantId } = await makeMetricSnapshot(db, {
    value: 0,
  });
  await makeMetricSnapshot(db, {
    workspaceId,
    postVariantId,
    value: null,
    measuredAt: TUESDAY,
  });

  const counts = await db
    .select({ value: metricSnapshots.value })
    .from(metricSnapshots)
    .where(eq(metricSnapshots.postVariantId, postVariantId))
    .orderBy(metricSnapshots.measuredAt);
  expect(counts).toEqual([{ value: 0 }, { value: null }]);
});

test("an empty count cannot be filled in later", async () => {
  const { db } = testDatabase;
  const { postVariantId } = await makeMetricSnapshot(db, { value: null });

  await expect(
    db
      .update(metricSnapshots)
      .set({ value: 4481 })
      .where(eq(metricSnapshots.postVariantId, postVariantId)),
  ).rejects.toMatchObject({
    cause: { constraint: "metric_snapshots_only_add" },
  });
});

test("a count cannot belong to a post of another workspace", async () => {
  const { db } = testDatabase;
  const { id: postVariantId } = await makePostVariant(db);

  await expect(makeMetricSnapshot(db, { postVariantId })).rejects.toMatchObject(
    {
      cause: { constraint: "metric_snapshots_variant_of_this_workspace" },
    },
  );
});

test.each([
  [{ value: -1 }, "metric_snapshots_not_negative"],
  // TypeScript refuses this one as well. Here we act as if somebody got around that.
  [{ metric: "veiws" as "views" }, "metric_snapshots_metric_known"],
])("the database refuses a count with %o", async (values, constraint) => {
  await expect(
    makeMetricSnapshot(testDatabase.db, values),
  ).rejects.toMatchObject({ cause: { constraint } });
});

test("a variant with counts cannot be deleted", async () => {
  const { db } = testDatabase;
  const { postVariantId } = await makeMetricSnapshot(db);

  await expect(
    db.delete(postVariants).where(eq(postVariants.id, postVariantId)),
  ).rejects.toMatchObject({
    cause: { constraint: "metric_snapshots_variant_of_this_workspace" },
  });
});
