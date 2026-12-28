CREATE TABLE "suggestion_evidence" (
	"workspace_id" uuid NOT NULL,
	"suggestion_id" uuid NOT NULL,
	"post_variant_id" uuid NOT NULL,
	CONSTRAINT "suggestion_evidence_suggestion_id_post_variant_id_pk" PRIMARY KEY("suggestion_id","post_variant_id")
);
--> statement-breakpoint
CREATE TABLE "suggestions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"social_account_id" uuid NOT NULL,
	"idea" text NOT NULL,
	"reason" text NOT NULL,
	"confidence" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"reject_reason" text,
	"answered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "suggestions_workspace_and_id" UNIQUE("workspace_id","id"),
	CONSTRAINT "suggestions_idea_not_empty" CHECK (btrim("suggestions"."idea") <> ''),
	CONSTRAINT "suggestions_reason_not_empty" CHECK (btrim("suggestions"."reason") <> ''),
	CONSTRAINT "suggestions_confidence_known" CHECK ("suggestions"."confidence" in ('low', 'medium', 'high')),
	CONSTRAINT "suggestions_status_known" CHECK ("suggestions"."status" in ('open', 'accepted', 'rejected')),
	CONSTRAINT "suggestions_answer_has_a_time" CHECK (("suggestions"."status" = 'open') = ("suggestions"."answered_at" is null)),
	CONSTRAINT "suggestions_no_has_a_reason" CHECK (case when "suggestions"."status" = 'rejected'
        then "suggestions"."reject_reason" is not null and btrim("suggestions"."reject_reason") <> ''
        else "suggestions"."reject_reason" is null
      end)
);
--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "suggestion_id" uuid;
--> statement-breakpoint
ALTER TABLE "suggestion_evidence" ADD CONSTRAINT "suggestion_evidence_suggestion_of_this_workspace" FOREIGN KEY ("workspace_id","suggestion_id") REFERENCES "public"."suggestions"("workspace_id","id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "suggestion_evidence" ADD CONSTRAINT "suggestion_evidence_variant_of_this_workspace" FOREIGN KEY ("workspace_id","post_variant_id") REFERENCES "public"."post_variants"("workspace_id","id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_account_of_this_workspace" FOREIGN KEY ("workspace_id","social_account_id") REFERENCES "public"."social_accounts"("workspace_id","id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_suggestion_of_this_workspace" FOREIGN KEY ("workspace_id","suggestion_id") REFERENCES "public"."suggestions"("workspace_id","id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
-- From here on, we wrote it ourselves. Drizzle has no words for a rule that looks at two tables.
--
-- No evidence, no suggestion. The suggestion is saved first and its evidence second, because the
-- evidence points to it. So Postgres must not look too early: "deferred" means it waits until the
-- transaction ends. Without evidence by then, it undoes everything.
CREATE FUNCTION "refuse_a_suggestion_without_evidence"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF NOT EXISTS (SELECT 1 FROM "suggestion_evidence" WHERE "suggestion_id" = NEW."id") THEN
		RAISE EXCEPTION 'A suggestion needs at least one post as evidence.'
			USING ERRCODE = 'check_violation', CONSTRAINT = 'suggestions_have_evidence';
	END IF;
	RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "suggestions_have_evidence" AFTER INSERT ON "suggestions"
	DEFERRABLE INITIALLY DEFERRED
	FOR EACH ROW EXECUTE FUNCTION "refuse_a_suggestion_without_evidence"();
