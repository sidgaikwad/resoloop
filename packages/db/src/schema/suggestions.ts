import type {
  SocialAccountId,
  SuggestionId,
  WorkspaceId,
} from "@resoloop/core/ids";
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
import { socialAccounts } from "./social-accounts.ts";

// One row for each thing we told somebody to do: "Post about your launch again. Your launch posts
// do better than your normal ones." Also what they said to it: yes, or no and why.
//
// Which posts it is based on is in suggestion_evidence. Without at least one, Postgres refuses the
// suggestion: that rule is at the end of migration 0009, because Drizzle cannot write it.
export const suggestions = pgTable(
  "suggestions",
  {
    id: uuid("id")
      .$type<SuggestionId>()
      .primaryKey()
      .default(sql`uuidv7()`),

    // Here so that Postgres can compare it: see the foreign key below.
    workspaceId: uuid("workspace_id").$type<WorkspaceId>().notNull(),

    // Where to post it. The account knows which platform that is.
    socialAccountId: uuid("social_account_id")
      .$type<SocialAccountId>()
      .notNull(),

    // What we suggested, in our words. When somebody changes the idea, their words go into the
    // post, and ours stay here. So we can see later what they changed.
    idea: text("idea").notNull(),

    // Why, in one sentence.
    reason: text("reason").notNull(),

    // How sure we are. Three words and not "87%", because nobody could say where the 87 comes from.
    confidence: text("confidence", {
      enum: ["low", "medium", "high"],
    }).notNull(),

    // open: nobody answered yet. accepted: they want to make it. rejected: they do not.
    //
    // A post has no state, because its state follows from its variants. This one follows from
    // nothing: it is the answer of a person, so we have to save it.
    status: text("status", { enum: ["open", "accepted", "rejected"] })
      .notNull()
      .default("open"),

    // Why not, in their own words: "No time this week." It tells us what to suggest next time.
    rejectReason: text("reject_reason"),

    answeredAt: timestamp("answered_at", { withTimezone: true }),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      name: "suggestions_account_of_this_workspace",
      columns: [table.workspaceId, table.socialAccountId],
      foreignColumns: [socialAccounts.workspaceId, socialAccounts.id],
    }),
    // The id alone is unique already. Evidence and posts point to these two together, so they
    // cannot belong to a suggestion of another workspace.
    unique("suggestions_workspace_and_id").on(table.workspaceId, table.id),
    check("suggestions_idea_not_empty", sql`btrim(${table.idea}) <> ''`),
    check("suggestions_reason_not_empty", sql`btrim(${table.reason}) <> ''`),
    check(
      "suggestions_confidence_known",
      sql`${table.confidence} in ('low', 'medium', 'high')`,
    ),
    check(
      "suggestions_status_known",
      sql`${table.status} in ('open', 'accepted', 'rejected')`,
    ),
    // An answer has a time, and no answer has none.
    check(
      "suggestions_answer_has_a_time",
      sql`(${table.status} = 'open') = (${table.answeredAt} is null)`,
    ),
    // A no comes with a reason, and only a no.
    check(
      "suggestions_no_has_a_reason",
      sql`case when ${table.status} = 'rejected'
        then ${table.rejectReason} is not null and btrim(${table.rejectReason}) <> ''
        else ${table.rejectReason} is null
      end`,
    ),
  ],
);
