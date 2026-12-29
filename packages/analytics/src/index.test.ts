import { createTestDatabase } from "@resoloop/test-kit/database";
import {
  makeMetricSnapshot,
  makeWorkspace,
} from "@resoloop/test-kit/factories";
import { sql } from "drizzle-orm";
import { afterAll, expect, test } from "vitest";
import { analyticsOn } from "./index.ts";

const testDatabase = await createTestDatabase();
afterAll(() => testDatabase.close());

const day = (number: number) => new Date(Date.UTC(2026, 11, number, 18));

// A post that we looked at on these days, saved in the order given. The total is null when the platform
// gave no number.
async function postWith(...looks: [day: number, total: number | null][]) {
  const { db } = testDatabase;
  const [[firstDay, value] = [1, 0], ...others] = looks;
  const { workspaceId, postVariantId } = await makeMetricSnapshot(db, {
    measuredAt: day(firstDay),
    value,
  });
  for (const [number, total] of others)
    await makeMetricSnapshot(db, {
      workspaceId,
      postVariantId,
      measuredAt: day(number),
      value: total,
    });
  return { workspaceId, postVariantId, metric: "views" as const };
}

test("says what came between two looks, also when one was missed", async () => {
  // Nobody looked on day 3.
  const post = await postWith([1, 1944], [2, 3110], [4, 4229]);

  expect(await analyticsOn(testDatabase.db).growth(post)).toEqual([
    { from: day(1), to: day(2), added: 1166 },
    { from: day(2), to: day(4), added: 1119 },
  ]);
});

test("a look without a number does not make the views go away and come back", async () => {
  const post = await postWith([1, 4229], [2, null], [3, 4632]);

  expect(await analyticsOn(testDatabase.db).growth(post)).toEqual([
    { from: day(1), to: day(3), added: 403 },
  ]);
});

test("goes by when we looked, and not by when the row was saved", async () => {
  const post = await postWith([3, 3809], [1, 1944], [2, 3110]);

  const steps = await testDatabase.db.transaction(async (tx) => {
    // The index holds the rows in the right order by luck. Without it, Postgres gives them in the
    // order they were saved, so this test fails when we forget to ask for an order.
    await tx.execute(sql`set local enable_indexscan = off`);
    await tx.execute(sql`set local enable_bitmapscan = off`);
    return analyticsOn(tx).growth(post);
  });

  expect(steps.map(({ added }) => added)).toEqual([1166, 699]);
});

test("does not mix views with likes, or one post with another", async () => {
  const { db } = testDatabase;
  const post = await postWith([1, 1000], [2, 1500]);
  await postWith([1, 7], [2, 9]);
  await makeMetricSnapshot(db, {
    workspaceId: post.workspaceId,
    postVariantId: post.postVariantId,
    metric: "likes",
    measuredAt: day(2),
    value: 12,
  });

  const steps = await analyticsOn(db).growth(post);

  expect(steps.map(({ added }) => added)).toEqual([500]);
});

test("another workspace sees nothing, even when it knows the post", async () => {
  const { db } = testDatabase;
  const post = await postWith([1, 1944], [2, 3110]);
  const { id: workspaceId } = await makeWorkspace(db, { name: "Other" });

  expect(await analyticsOn(db).growth({ ...post, workspaceId })).toEqual([]);
});
