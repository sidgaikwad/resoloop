-- This one was at the end when Drizzle wrote this file. It has to come first, because the foreign key
-- below points to it.
ALTER TABLE "post_variants" ADD CONSTRAINT "post_variants_workspace_and_id" UNIQUE("workspace_id","id");
--> statement-breakpoint
CREATE TABLE "metric_snapshots" (
	"workspace_id" uuid NOT NULL,
	"post_variant_id" uuid NOT NULL,
	"metric" text NOT NULL,
	"value" bigint NOT NULL,
	"measured_at" timestamp with time zone NOT NULL,
	"platform_day" date NOT NULL,
	CONSTRAINT "metric_snapshots_post_variant_id_metric_measured_at_pk" PRIMARY KEY("post_variant_id","metric","measured_at"),
	CONSTRAINT "metric_snapshots_metric_known" CHECK ("metric_snapshots"."metric" in ('views', 'likes', 'comments')),
	CONSTRAINT "metric_snapshots_not_negative" CHECK ("metric_snapshots"."value" >= 0)
);
--> statement-breakpoint
ALTER TABLE "metric_snapshots" ADD CONSTRAINT "metric_snapshots_variant_of_this_workspace" FOREIGN KEY ("workspace_id","post_variant_id") REFERENCES "public"."post_variants"("workspace_id","id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
-- From here on, we wrote it ourselves. Drizzle has no words for a rule about changing a row.
--
-- A count is never changed. When there is a newer one, it gets a row of its own. Deleting is still
-- allowed: when a customer leaves, their numbers have to go too.
CREATE FUNCTION "refuse_to_change_a_count"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	RAISE EXCEPTION 'A count is never changed. Add a new row instead.'
		USING ERRCODE = 'restrict_violation', CONSTRAINT = 'metric_snapshots_only_add';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "metric_snapshots_only_add" BEFORE UPDATE ON "metric_snapshots"
	FOR EACH STATEMENT EXECUTE FUNCTION "refuse_to_change_a_count"();
