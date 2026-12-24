import type { WorkspaceId } from "@resoloop/core/ids";
import { sql } from "drizzle-orm";
import { check, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// One workspace is one company or one creator.
// Accounts, posts and numbers will each belong to a workspace,
// so one customer never sees another customer's data.
export const workspaces = pgTable(
  "workspaces",
  {
    // Postgres makes the id. Version 7 ids start with the time, so new rows
    // stay in order and the table stays fast when it is big.
    id: uuid("id")
      .$type<WorkspaceId>()
      .primaryKey()
      .default(sql`uuidv7()`),

    name: text("name").notNull(),

    // The exact moment, whatever time zone you are in.
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // The last guard: the database itself refuses an empty name.
    check("workspaces_name_not_empty", sql`btrim(${table.name}) <> ''`),
  ],
);
