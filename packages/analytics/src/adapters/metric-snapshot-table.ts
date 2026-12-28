import type { Database } from "@resoloop/db/client";
import { metricSnapshots } from "@resoloop/db/schema/metric-snapshots";
import { and, asc, eq } from "drizzle-orm";
import type { ReadingStore } from "../domain/growth.ts";

// The only file in this folder that knows the table with the counts.
export function metricSnapshotTable(db: Database): ReadingStore {
  return {
    async readings({ workspaceId, postVariantId, metric }) {
      return db
        .select({
          measuredAt: metricSnapshots.measuredAt,
          total: metricSnapshots.value,
        })
        .from(metricSnapshots)
        .where(
          and(
            // The post alone would be enough to find the rows. With the workspace, somebody who
            // knows the id of a post of another customer still gets nothing.
            eq(metricSnapshots.workspaceId, workspaceId),
            eq(metricSnapshots.postVariantId, postVariantId),
            eq(metricSnapshots.metric, metric),
          ),
        )
        .orderBy(asc(metricSnapshots.measuredAt));
    },
  };
}
