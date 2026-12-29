import type { Database } from "@resoloop/db/client";
import { metricDayReports } from "@resoloop/db/schema/metric-day-reports";
import { and, eq } from "drizzle-orm";
import type { DayReportStore } from "../domain/days.ts";

// The only file in this folder that knows the table with the numbers for each day.
export function metricDayReportTable(db: Database): DayReportStore {
  return {
    async dayReports({ workspaceId, postVariantId, metric }) {
      return db
        .select({
          day: metricDayReports.platformDay,
          added: metricDayReports.value,
          measuredAt: metricDayReports.measuredAt,
        })
        .from(metricDayReports)
        .where(
          and(
            // With the workspace, somebody who knows the id of a post of another customer still gets
            // nothing.
            eq(metricDayReports.workspaceId, workspaceId),
            eq(metricDayReports.postVariantId, postVariantId),
            eq(metricDayReports.metric, metric),
          ),
        );
    },
  };
}
