import type { PostVariantId, WorkspaceId } from "@resoloop/core/ids";
import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  date,
  foreignKey,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { postVariants } from "./post-variants.ts";

// What a platform said about one day. "1 October had 650 views", and we heard that on 4 October.
//
// YouTube Analytics talks like this. It needs two or three days to count a day, and it may correct it
// later. Then there is a second row about the same day, "699", and the newest one counts. We keep the
// first one, so we can still say what we knew on 4 October. Postgres refuses to change a row, with the
// same rule as metric_snapshots: see the end of migration 0011.
//
// It is not in metric_snapshots, because that one holds totals so far. 699 in one day and 3,809 since the
// beginning are two kinds of numbers, and nobody should ever take one away from the other.
export const metricDayReports = pgTable(
  "metric_day_reports",
  {
    // Here so that Postgres can compare it: see the foreign key below.
    workspaceId: uuid("workspace_id").$type<WorkspaceId>().notNull(),

    postVariantId: uuid("post_variant_id").$type<PostVariantId>().notNull(),

    metric: text("metric", { enum: ["views", "likes", "comments"] }).notNull(),

    // The day it is about, as the platform counts days.
    platformDay: date("platform_day").notNull(),

    // Only what came on that day. It may be below zero, when more likes were taken back than given.
    // Never empty: a day that the platform leaves out gets no row, and then we see which day is missing.
    value: bigint("value", { mode: "number" }).notNull(),

    // When we asked. The newest answer about a day counts.
    measuredAt: timestamp("measured_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    // The day is in the key, because one answer tells us about many days at once.
    // The name is ours: Postgres cuts names after 63 letters, and the one from Drizzle has 69.
    primaryKey({
      name: "metric_day_reports_key",
      columns: [
        table.postVariantId,
        table.metric,
        table.platformDay,
        table.measuredAt,
      ],
    }),
    foreignKey({
      name: "metric_day_reports_variant_of_this_workspace",
      columns: [table.workspaceId, table.postVariantId],
      foreignColumns: [postVariants.workspaceId, postVariants.id],
    }),
    check(
      "metric_day_reports_metric_known",
      sql`${table.metric} in ('views', 'likes', 'comments')`,
    ),
  ],
);
