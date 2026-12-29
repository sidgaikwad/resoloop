import { createTestDatabase } from "@resoloop/test-kit/database";
import {
  makeMetricDayReport,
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

// YouTube said on 30 December that the 27th had 650 views, and corrected it on 1 January. The correction
// is saved first, as when the job with the old answer got stuck.
async function correctedDay() {
  const { db } = testDatabase;
  const { workspaceId, postVariantId } = await makeMetricDayReport(db, {
    platformDay: "2026-12-27",
    value: 699,
    measuredAt: day(32),
  });
  await makeMetricDayReport(db, {
    workspaceId,
    postVariantId,
    platformDay: "2026-12-27",
    value: 650,
    measuredAt: day(30),
  });
  return { workspaceId, postVariantId, metric: "views" as const };
}

test("a corrected day has the newest number, also when the old one was saved last", async () => {
  const post = await correctedDay();

  expect(await analyticsOn(testDatabase.db).days(post)).toEqual([
    { day: "2026-12-27", added: 699, measuredAt: day(32) },
  ]);
});

test("the days of likes and of other posts stay out", async () => {
  const { db } = testDatabase;
  const { workspaceId, postVariantId, metric } = await correctedDay();
  await makeMetricDayReport(db, { workspaceId, platformDay: "2026-12-28" });
  await makeMetricDayReport(db, {
    workspaceId,
    postVariantId,
    metric: "likes",
    platformDay: "2026-12-29",
  });

  const days = await analyticsOn(db).days({
    workspaceId,
    postVariantId,
    metric,
  });

  expect(days.map(({ day }) => day)).toEqual(["2026-12-27"]);
});

test("another workspace sees no days, even when it knows the post", async () => {
  const { db } = testDatabase;
  const post = await correctedDay();
  const { id: workspaceId } = await makeWorkspace(db, { name: "Other" });

  expect(await analyticsOn(db).days({ ...post, workspaceId })).toEqual([]);
});
