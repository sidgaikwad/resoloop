import type { PersonId, WorkspaceId } from "@resoloop/core/ids";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { people } from "./people.ts";
import { workspaces } from "./workspaces.ts";

// One row for each person in each workspace, and what they may do there.
// The role is here, and not with the person, because the same person can be an editor in
// one workspace and the owner of another.
export const memberships = pgTable(
  "memberships",
  {
    // When a workspace is deleted, its memberships go with it. The people stay.
    workspaceId: uuid("workspace_id")
      .$type<WorkspaceId>()
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),

    // Postgres refuses to delete a person who is still in a workspace. They could be its
    // only owner, so somebody has to decide first who takes over.
    personId: uuid("person_id")
      .$type<PersonId>()
      .notNull()
      .references(() => people.id),

    // owner: everything, also the bill. editor: writes posts. approver: says yes before a
    // post goes out. viewer: only looks.
    //
    // There is no default. Whoever adds a person has to say what they may do.
    role: text("role", {
      enum: ["owner", "editor", "approver", "viewer"],
    }).notNull(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // The two together are the key, so nobody is in the same workspace twice with two roles.
    // It also makes "who is in this workspace?" fast.
    primaryKey({ columns: [table.workspaceId, table.personId] }),
    // For the other direction: "which workspaces is Ben in?"
    index("memberships_person").on(table.personId),
    check(
      "memberships_role_known",
      sql`${table.role} in ('owner', 'editor', 'approver', 'viewer')`,
    ),
  ],
);
