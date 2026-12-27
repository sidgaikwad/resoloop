import type { MediaAssetId, WorkspaceId } from "@resoloop/core/ids";
import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { workspaces } from "./workspaces.ts";

// One row for each video or picture that somebody uploads. The file itself is in the file
// storage. Here is only where it is, and what we know about it.
//
// The row is written before the upload starts. When the upload breaks halfway, the storage keeps
// the pieces but does not list them, and without this row nobody would know they are there.
export const mediaAssets = pgTable(
  "media_assets",
  {
    id: uuid("id")
      .$type<MediaAssetId>()
      .primaryKey()
      .default(sql`uuidv7()`),

    // Postgres refuses to delete a workspace that still has files. They have to be deleted from
    // the storage first, or we would pay for files that nobody can find.
    workspaceId: uuid("workspace_id")
      .$type<WorkspaceId>()
      .notNull()
      .references(() => workspaces.id),

    kind: text("kind", { enum: ["video", "image"] }).notNull(),

    // Where the file is in the storage. We make this up ourselves, and never take the name of the
    // file: two people may both upload "video.mp4".
    storageKey: text("storage_key").notNull().unique(),

    // uploading: not all of it has arrived. processing: it has, and we look what is inside.
    // ready: we may post it. failed: it broke on the way, or it is no real video.
    status: text("status", {
      enum: ["uploading", "processing", "ready", "failed"],
    })
      .notNull()
      .default("uploading"),

    // What we find when we look inside the file. Until then it is empty, because we do not know
    // it. We never believe what the browser says about it.
    //
    // A bigint, because an integer ends at 2 GB, and a long phone video is bigger.
    sizeBytes: bigint("size_bytes", { mode: "number" }),
    width: integer("width"),
    height: integer("height"),
    // How the picture is packed, such as "h264" for a video or "jpeg" for an image.
    codec: text("codec"),
    // A fingerprint of the content. The same file has the same one, whatever it is called.
    contentHash: text("content_hash"),
    // Only for a video. In thousandths of a second.
    durationMs: integer("duration_ms"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // The id alone is unique already. A variant of a post points to these two together, so it
    // cannot use a video of another workspace.
    unique("media_assets_workspace_and_id").on(table.workspaceId, table.id),
    check("media_assets_kind_known", sql`${table.kind} in ('video', 'image')`),
    check(
      "media_assets_status_known",
      sql`${table.status} in ('uploading', 'processing', 'ready', 'failed')`,
    ),
    // "Ready" is a promise: whoever reads such a row finds everything filled in.
    check(
      "media_assets_ready_is_complete",
      sql`${table.status} <> 'ready' or (
        ${table.sizeBytes} is not null
        and ${table.width} is not null
        and ${table.height} is not null
        and ${table.codec} is not null
        and ${table.contentHash} is not null
        and (${table.kind} = 'image' or ${table.durationMs} is not null)
      )`,
    ),
    // An empty field passes this one. It only refuses 0 and less.
    check(
      "media_assets_more_than_zero",
      sql`${table.sizeBytes} > 0 and ${table.width} > 0 and ${table.height} > 0 and ${table.durationMs} > 0`,
    ),
  ],
);
