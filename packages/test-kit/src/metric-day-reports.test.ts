import { metricDayReports } from "@resoloop/db/schema/metric-day-reports";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createTestDatabase } from "./database.ts";
import { makeMetricDayReport, makePostVariant } from "./factories.ts";

let testDatabase: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase.close());

const LATER = new Date("2027-01-01T18:00:00Z");

test("a correction leaves the first answer where it is", async () => {
  const { db } = testDatabase;
  const first = await makeMetricDayReport(db, { value: 650 });
  const { workspaceId, postVariantId } = first;
  const corrected = await makeMetricDayReport(db, {
    workspaceId,
    postVariantId,
    value: 699,
    measuredAt: LATER,
  });

  const reports = await db
    .select()
    .from(metricDayReports)
    .where(eq(metricDayReports.postVariantId, postVariantId))
    .orderBy(metricDayReports.measuredAt);
  expect(reports).toEqual([first, corrected]);
});

test("what a platform said cannot be changed", async () => {
  const { db } = testDatabase;
  const { postVariantId } = await makeMetricDayReport(db, { value: 650 });

  await expect(
    db
      .update(metricDayReports)
      .set({ value: 699 })
      .where(eq(metricDayReports.postVariantId, postVariantId)),
  ).rejects.toMatchObject({
    cause: { constraint: "metric_day_reports_only_add" },
  });
});

test("the reports of a customer who leaves can be deleted", async () => {
  const { db } = testDatabase;
  const { postVariantId } = await makeMetricDayReport(db);
  const mine = eq(metricDayReports.postVariantId, postVariantId);

  await db.delete(metricDayReports).where(mine);

  expect(await db.select().from(metricDayReports).where(mine)).toEqual([]);
});

test("one answer can tell about many days", async () => {
  const { db } = testDatabase;
  const { workspaceId, postVariantId, measuredAt } =
    await makeMetricDayReport(db);

  const nextDay = await makeMetricDayReport(db, {
    workspaceId,
    postVariantId,
    measuredAt,
    platformDay: "2026-12-28",
  });

  expect(nextDay.platformDay).toBe("2026-12-28");
});

test("a job that runs twice adds the same answer only once", async () => {
  const { db } = testDatabase;
  const report = await makeMetricDayReport(db);

  await db.insert(metricDayReports).values(report).onConflictDoNothing();

  expect(
    await db
      .select()
      .from(metricDayReports)
      .where(eq(metricDayReports.postVariantId, report.postVariantId)),
  ).toEqual([report]);
});

test("a day may be below zero, when more likes were taken back than given", async () => {
  const { value } = await makeMetricDayReport(testDatabase.db, {
    metric: "likes",
    value: -3,
  });

  expect(value).toBe(-3);
});

test("a report cannot belong to a post of another workspace", async () => {
  const { db } = testDatabase;
  const { id: postVariantId } = await makePostVariant(db);

  await expect(
    makeMetricDayReport(db, { postVariantId }),
  ).rejects.toMatchObject({
    cause: { constraint: "metric_day_reports_variant_of_this_workspace" },
  });
});

test("the database refuses a number it does not know", async () => {
  await expect(
    // TypeScript refuses this one as well. Here we act as if somebody got around that.
    makeMetricDayReport(testDatabase.db, { metric: "veiws" as "views" }),
  ).rejects.toMatchObject({
    cause: { constraint: "metric_day_reports_metric_known" },
  });
});
