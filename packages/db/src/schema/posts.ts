import type { PostId, SuggestionId, WorkspaceId } from "@resoloop/core/ids";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { suggestions } from "./suggestions.ts";
import { workspaces } from "./workspaces.ts";

// One row for each idea, such as "We launched our app today". What really goes out is in
// post_variants: one row for each account the idea goes to.
//
// There is no state in here, on purpose. "Partly posted" follows from the variants, so we work
// it out when somebody asks. We tried saving it too: when three variants finished in the same
// moment, the saved word was wrong for every one of 1,000 posts.
export const posts = pgTable(
  "posts",
  {
    id: uuid("id")
      .$type<PostId>()
      .primaryKey()
      .default(sql`uuidv7()`),

    // Postgres refuses to delete a workspace that still has posts. Somebody has to decide first
    // what happens to them.
    workspaceId: uuid("workspace_id")
      .$type<WorkspaceId>()
      .notNull()
      .references(() => workspaces.id),

    // In the words of the person who had it. Only the workspace sees it, and it is never posted.
    idea: text("idea").notNull(),

    // The suggestion it came from. Empty when somebody had the idea without us. With this, we can
    // ask in four weeks whether our suggestions brought more views than their own ideas.
    suggestionId: uuid("suggestion_id").$type<SuggestionId>(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // The id alone is unique already. A variant points to these two together, so it cannot
    // belong to a post of another workspace. It also makes "the newest posts of this workspace"
    // fast.
    unique("posts_workspace_and_id").on(table.workspaceId, table.id),
    // Without a suggestion, Postgres has nothing to compare and skips this one.
    foreignKey({
      name: "posts_suggestion_of_this_workspace",
      columns: [table.workspaceId, table.suggestionId],
      foreignColumns: [suggestions.workspaceId, suggestions.id],
    }),
    check("posts_idea_not_empty", sql`btrim(${table.idea}) <> ''`),
  ],
);
