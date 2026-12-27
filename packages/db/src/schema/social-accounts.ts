import type { SocialAccountId, WorkspaceId } from "@resoloop/core/ids";
import { sql } from "drizzle-orm";
import {
  check,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { workspaces } from "./workspaces.ts";

// One row for each Instagram, YouTube or X account that a workspace connected.
// Posts and their numbers will belong to one of these rows.
//
// The key that lets us post is never in here. It gets a table of its own, so a question about
// accounts cannot show it by mistake.
export const socialAccounts = pgTable(
  "social_accounts",
  {
    id: uuid("id")
      .$type<SocialAccountId>()
      .primaryKey()
      .default(sql`uuidv7()`),

    // Postgres refuses to delete a workspace that still has an account. We have to disconnect
    // it at the platform first, or Instagram would go on trusting a key that nobody looks after.
    workspaceId: uuid("workspace_id")
      .$type<WorkspaceId>()
      .notNull()
      .references(() => workspaces.id),

    platform: text("platform", {
      enum: ["instagram", "youtube", "x"],
    }).notNull(),

    // What the platform itself calls the account. It never changes, so this is how we find the
    // account again. It is text, because YouTube uses letters too, and because JavaScript cannot
    // hold every number this long: 17841405822304915 turns into 17841405822304916.
    platformUserId: text("platform_user_id").notNull(),

    // The name people see, such as "acme". Only for showing: it can change any day.
    handle: text("handle").notNull(),

    // Does the connection work? "needs_reconnect": our key is too old, or was refused.
    // "permission_removed": the owner took it back on the platform. We make a row right after
    // connecting, so it starts healthy.
    status: text("status", {
      enum: ["healthy", "needs_reconnect", "permission_removed"],
    })
      .notNull()
      .default("healthy"),

    // What the owner allowed, in the platform's own words. It can be less than we asked for.
    scopes: text("scopes").array().notNull(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Connecting the same account again must find this row, and not add a second one.
    // Another workspace may connect it too, and gets a row of its own.
    unique("social_accounts_once_per_workspace").on(
      table.workspaceId,
      table.platform,
      table.platformUserId,
    ),
    // The id alone is unique already. A variant of a post points to these two together, so it
    // cannot go to the account of another workspace.
    unique("social_accounts_workspace_and_id").on(table.workspaceId, table.id),
    check(
      "social_accounts_platform_known",
      sql`${table.platform} in ('instagram', 'youtube', 'x')`,
    ),
    check(
      "social_accounts_status_known",
      sql`${table.status} in ('healthy', 'needs_reconnect', 'permission_removed')`,
    ),
    check(
      "social_accounts_user_id_not_empty",
      sql`btrim(${table.platformUserId}) <> ''`,
    ),
  ],
);
