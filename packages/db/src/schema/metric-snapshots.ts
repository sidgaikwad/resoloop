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

// One row for each time we ask a platform for a number. "Views, on Tuesday at 18:00: 400."
//
// We only add rows, and never change one. The platform tells us the total so far, so when 400
// replaced the 100 from Monday, nobody could say anymore that Tuesday brought 300. Postgres
// refuses a change: that rule is at the end of migration 0008, because Drizzle cannot write it.
export const metricSnapshots = pgTable(
  "metric_snapshots",
  {
    // Here so that Postgres can compare it: see the foreign key below.
    workspaceId: uuid("workspace_id").$type<WorkspaceId>().notNull(),

    // What was counted. It knows its account, so the account is not in here again.
    postVariantId: uuid("post_variant_id").$type<PostVariantId>().notNull(),

    // The three that every platform has. More of them come when we write down what each one means.
    metric: text("metric", { enum: ["views", "likes", "comments"] }).notNull(),

    // The total so far, and not what is new. A bigint, because an integer ends at 2.1 billion,
    // and there are videos with more views.
    //
    // Empty (null) when the platform answered, but without a number. We never write 0 for that: 0 says
    // "nobody saw it", and empty says "we do not know". A new post can really have 0 views.
    value: bigint("value", { mode: "number" }),

    // When we asked.
    measuredAt: timestamp("measured_at", { withTimezone: true }).notNull(),

    // Which day it is about, in the words of the platform. That can be another day than ours:
    // YouTube's day ends at midnight in California, and by then it is afternoon in India.
    platformDay: date("platform_day").notNull(),
  },
  (table) => [
    // The three together are the key. So when a job runs twice, the same count is not there twice.
    // It also makes "how did the views of this post grow?" fast.
    primaryKey({
      columns: [table.postVariantId, table.metric, table.measuredAt],
    }),
    foreignKey({
      name: "metric_snapshots_variant_of_this_workspace",
      columns: [table.workspaceId, table.postVariantId],
      foreignColumns: [postVariants.workspaceId, postVariants.id],
    }),
    check(
      "metric_snapshots_metric_known",
      sql`${table.metric} in ('views', 'likes', 'comments')`,
    ),
    check("metric_snapshots_not_negative", sql`${table.value} >= 0`),
  ],
);
