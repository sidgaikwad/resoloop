import type { PersonId } from "@resoloop/core/ids";
import { sql } from "drizzle-orm";
import { check, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// One row for each person who uses Resoloop, however many workspaces they work in.
// It says who somebody is, and not how they log in. That gets tables of its own later.
export const people = pgTable(
  "people",
  {
    id: uuid("id")
      .$type<PersonId>()
      .primaryKey()
      .default(sql`uuidv7()`),

    name: text("name").notNull(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [check("people_name_not_empty", sql`btrim(${table.name}) <> ''`)],
);
