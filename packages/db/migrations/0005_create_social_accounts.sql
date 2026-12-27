CREATE TABLE "social_accounts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"platform" text NOT NULL,
	"platform_user_id" text NOT NULL,
	"handle" text NOT NULL,
	"status" text DEFAULT 'healthy' NOT NULL,
	"scopes" text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_accounts_once_per_workspace" UNIQUE("workspace_id","platform","platform_user_id"),
	CONSTRAINT "social_accounts_platform_known" CHECK ("social_accounts"."platform" in ('instagram', 'youtube', 'x')),
	CONSTRAINT "social_accounts_status_known" CHECK ("social_accounts"."status" in ('healthy', 'needs_reconnect', 'permission_removed')),
	CONSTRAINT "social_accounts_user_id_not_empty" CHECK (btrim("social_accounts"."platform_user_id") <> '')
);
--> statement-breakpoint
ALTER TABLE "social_accounts" ADD CONSTRAINT "social_accounts_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;