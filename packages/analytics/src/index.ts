import type { Database } from "@resoloop/db/client";
import { metricDayReportTable } from "./adapters/metric-day-report-table.ts";
import { metricSnapshotTable } from "./adapters/metric-snapshot-table.ts";
import { showDays } from "./application/show-days.ts";
import { showGrowth } from "./application/show-growth.ts";
import type { Counter } from "./domain/growth.ts";

// The front door of this folder: everything about numbers. Other folders can only use what is here.
//
//   const analytics = analyticsOn(app.db);
//   await analytics.growth({ workspaceId, postVariantId, metric: "views" });
//   await analytics.days({ workspaceId, postVariantId, metric: "views" });
//
// Two ways to know what is new, because the platforms talk in two ways. "growth" works it out from the
// totals. "days" is what the platform itself said about each day, which YouTube does and Instagram does not.
export function analyticsOn(db: Database) {
  const totals = metricSnapshotTable(db);
  const dayReports = metricDayReportTable(db);

  return {
    growth: (counter: Counter) => showGrowth(totals, counter),
    days: (counter: Counter) => showDays(dayReports, counter),
  };
}
