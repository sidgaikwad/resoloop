import type {
  MediaAssetId,
  PostId,
  PostVariantId,
  SocialAccountId,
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
import { mediaAssets } from "./media-assets.ts";
import { posts } from "./posts.ts";
import { socialAccounts } from "./social-accounts.ts";

// One row for each account an idea goes to, with its own text. "We launched our app today" can
// be a video with a short text on Instagram, and only 280 characters on X.
//
// Each one also has its own state. When X fails and Instagram worked, we try only X again, and
// nothing is posted twice.
export const postVariants = pgTable(
  "post_variants",
  {
    id: uuid("id")
      .$type<PostVariantId>()
      .primaryKey()
      .default(sql`uuidv7()`),

    // The post has it too. It is here again so that Postgres can compare: see the three foreign
    // keys below.
    workspaceId: uuid("workspace_id").$type<WorkspaceId>().notNull(),

    postId: uuid("post_id").$type<PostId>().notNull(),

    // Where it goes. The account knows which platform that is.
    socialAccountId: uuid("social_account_id")
      .$type<SocialAccountId>()
      .notNull(),

    // The video or picture. Empty when there is only text, as on X.
    mediaAssetId: uuid("media_asset_id").$type<MediaAssetId>(),

    // Only YouTube has one.
    title: text("title"),

    // The text below the video, or the whole post on X. It may be empty: a picture can go without
    // words.
    caption: text("caption").notNull(),

    // draft: somebody still writes it. posting: we are sending it. posted: people can see it.
    // failed: it did not work, and we may try again.
    status: text("status", {
      enum: ["draft", "posting", "posted", "failed"],
    })
      .notNull()
      .default("draft"),

    // What the platform itself calls the post. We need it to ask for its numbers.
    platformPostId: text("platform_post_id"),

    postedAt: timestamp("posted_at", { withTimezone: true }),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // These compare the workspace as well as the id. So a post can never go out on the account
    // of another customer, not even when our own code makes a mistake.
    foreignKey({
      name: "post_variants_post_of_this_workspace",
      columns: [table.workspaceId, table.postId],
      foreignColumns: [posts.workspaceId, posts.id],
    }),
    foreignKey({
      name: "post_variants_account_of_this_workspace",
      columns: [table.workspaceId, table.socialAccountId],
      foreignColumns: [socialAccounts.workspaceId, socialAccounts.id],
    }),
    // Without a video or picture, Postgres has nothing to compare and skips this one.
    foreignKey({
      name: "post_variants_media_of_this_workspace",
      columns: [table.workspaceId, table.mediaAssetId],
      foreignColumns: [mediaAssets.workspaceId, mediaAssets.id],
    }),
    // Trying again must change this row, and not add a second one.
    unique("post_variants_once_per_account").on(
      table.postId,
      table.socialAccountId,
    ),
    // The id alone is unique already. A count points to these two together, so it cannot belong
    // to a post of another workspace.
    unique("post_variants_workspace_and_id").on(table.workspaceId, table.id),
    // One post on Instagram is one row here, or its views would count twice.
    unique("post_variants_platform_post_once").on(
      table.socialAccountId,
      table.platformPostId,
    ),
    check(
      "post_variants_status_known",
      sql`${table.status} in ('draft', 'posting', 'posted', 'failed')`,
    ),
    // "Posted" is a promise: we know when, and we can find it on the platform.
    check(
      "post_variants_posted_is_complete",
      sql`${table.status} <> 'posted' or (
        ${table.platformPostId} is not null
        and ${table.postedAt} is not null
      )`,
    ),
  ],
);
