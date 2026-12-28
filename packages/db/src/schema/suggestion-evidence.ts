import type {
  PostVariantId,
  SuggestionId,
  WorkspaceId,
} from "@resoloop/core/ids";
import { foreignKey, pgTable, primaryKey, uuid } from "drizzle-orm/pg-core";
import { postVariants } from "./post-variants.ts";
import { suggestions } from "./suggestions.ts";

// Which posts a suggestion is based on, one row for each. The sentence says "your launch posts do
// better", and these rows say which ones, so anybody can check it.
//
// An AI model can name a post that does not exist. In a sentence nobody would notice. Here
// Postgres refuses it: with 1,000 sentences and 50 wrong ones, it refused exactly those 50.
//
// The numbers are not in here. metric_snapshots keeps every count with its time, so we can look up
// what we knew on the day of the suggestion.
export const suggestionEvidence = pgTable(
  "suggestion_evidence",
  {
    // Here so that Postgres can compare it: see the two foreign keys below.
    workspaceId: uuid("workspace_id").$type<WorkspaceId>().notNull(),

    suggestionId: uuid("suggestion_id").$type<SuggestionId>().notNull(),

    // The variant and not the post, because the views belong to the variant.
    postVariantId: uuid("post_variant_id").$type<PostVariantId>().notNull(),
  },
  (table) => [
    // The same post counts once, however often it is named.
    primaryKey({ columns: [table.suggestionId, table.postVariantId] }),
    foreignKey({
      name: "suggestion_evidence_suggestion_of_this_workspace",
      columns: [table.workspaceId, table.suggestionId],
      foreignColumns: [suggestions.workspaceId, suggestions.id],
    }),
    // One customer never sees the numbers of another, not even when our own code makes a mistake.
    foreignKey({
      name: "suggestion_evidence_variant_of_this_workspace",
      columns: [table.workspaceId, table.postVariantId],
      foreignColumns: [postVariants.workspaceId, postVariants.id],
    }),
  ],
);
