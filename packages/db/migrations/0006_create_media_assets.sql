CREATE TABLE "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"storage_key" text NOT NULL,
	"status" text DEFAULT 'uploading' NOT NULL,
	"size_bytes" bigint,
	"width" integer,
	"height" integer,
	"codec" text,
	"content_hash" text,
	"duration_ms" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_assets_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "media_assets_kind_known" CHECK ("media_assets"."kind" in ('video', 'image')),
	CONSTRAINT "media_assets_status_known" CHECK ("media_assets"."status" in ('uploading', 'processing', 'ready', 'failed')),
	CONSTRAINT "media_assets_ready_is_complete" CHECK ("media_assets"."status" <> 'ready' or (
        "media_assets"."size_bytes" is not null
        and "media_assets"."width" is not null
        and "media_assets"."height" is not null
        and "media_assets"."codec" is not null
        and "media_assets"."content_hash" is not null
        and ("media_assets"."kind" = 'image' or "media_assets"."duration_ms" is not null)
      )),
	CONSTRAINT "media_assets_more_than_zero" CHECK ("media_assets"."size_bytes" > 0 and "media_assets"."width" > 0 and "media_assets"."height" > 0 and "media_assets"."duration_ms" > 0)
);
--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;