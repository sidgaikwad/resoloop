import type { JobId } from "@resoloop/core/ids";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// One row for each piece of work that is too long to wait for.
// It is written down before we answer, so the work is not lost when the API stops:
// the row is still here, and it says how far the work got.
export const jobs = pgTable(
  "jobs",
  {
    id: uuid("id")
      .$type<JobId>()
      .primaryKey()
      .default(sql`uuidv7()`),

    // What to do, such as "import-workspaces".
    kind: text("kind").notNull(),

    // What to do it with: a list, and each step of the work takes one item from it.
    items: jsonb("items").$type<object[]>().notNull(),

    // How many items there are, and how many are done. "12 of 200".
    // "done" is also the bookmark: the next step takes the item behind it.
    total: integer("total").notNull(),
    done: integer("done").notNull().default(0),

    status: text("status", {
      enum: ["waiting", "working", "finished", "failed", "cancelled"],
    })
      .notNull()
      .default("waiting"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "jobs_status_known",
      sql`${table.status} in ('waiting', 'working', 'finished', 'failed', 'cancelled')`,
    ),
    check("jobs_done_fits", sql`${table.done} between 0 and ${table.total}`),
    // A short list of only the jobs that still need work. Finding the next one stays
    // fast, however many finished jobs pile up behind it.
    index("jobs_unfinished")
      .on(table.id)
      .where(sql`${table.status} in ('waiting', 'working')`),
  ],
);
