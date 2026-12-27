-- These two were at the end when Drizzle wrote this file. They have to come first: the foreign keys
-- below point to them, and Postgres refuses one that points to a rule that does not exist yet.
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_workspace_and_id" UNIQUE("workspace_id","id");
--> statement-breakpoint
ALTER TABLE "social_accounts" ADD CONSTRAINT "social_accounts_workspace_and_id" UNIQUE("workspace_id","id");
--> statement-breakpoint
CREATE TABLE "post_variants" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"post_id" uuid NOT NULL,
	"social_account_id" uuid NOT NULL,
	"media_asset_id" uuid,
	"title" text,
	"caption" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"platform_post_id" text,
	"posted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "post_variants_once_per_account" UNIQUE("post_id","social_account_id"),
	CONSTRAINT "post_variants_platform_post_once" UNIQUE("social_account_id","platform_post_id"),
	CONSTRAINT "post_variants_status_known" CHECK ("post_variants"."status" in ('draft', 'posting', 'posted', 'failed')),
	CONSTRAINT "post_variants_posted_is_complete" CHECK ("post_variants"."status" <> 'posted' or (
        "post_variants"."platform_post_id" is not null
        and "post_variants"."posted_at" is not null
      ))
);
--> statement-breakpoint
CREATE TABLE "posts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"idea" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "posts_workspace_and_id" UNIQUE("workspace_id","id"),
	CONSTRAINT "posts_idea_not_empty" CHECK (btrim("posts"."idea") <> '')
);
--> statement-breakpoint
ALTER TABLE "post_variants" ADD CONSTRAINT "post_variants_post_of_this_workspace" FOREIGN KEY ("workspace_id","post_id") REFERENCES "public"."posts"("workspace_id","id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "post_variants" ADD CONSTRAINT "post_variants_account_of_this_workspace" FOREIGN KEY ("workspace_id","social_account_id") REFERENCES "public"."social_accounts"("workspace_id","id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "post_variants" ADD CONSTRAINT "post_variants_media_of_this_workspace" FOREIGN KEY ("workspace_id","media_asset_id") REFERENCES "public"."media_assets"("workspace_id","id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;