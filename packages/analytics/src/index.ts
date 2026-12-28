import type { Database } from "@resoloop/db/client";
import { metricSnapshotTable } from "./adapters/metric-snapshot-table.ts";
import { showGrowth } from "./application/show-growth.ts";
import type { Counter } from "./domain/growth.ts";

// The front door of this folder: everything about numbers. Other folders can only use what is here.
//
//   const analytics = analyticsOn(app.db);
//   await analytics.growth({ workspaceId, postVariantId, metric: "views" });
export function analyticsOn(db: Database) {
  const store = metricSnapshotTable(db);

  return {
    growth: (counter: Counter) => showGrowth(store, counter),
  };
}
