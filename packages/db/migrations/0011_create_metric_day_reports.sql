CREATE TABLE "metric_day_reports" (
	"workspace_id" uuid NOT NULL,
	"post_variant_id" uuid NOT NULL,
	"metric" text NOT NULL,
	"platform_day" date NOT NULL,
	"value" bigint NOT NULL,
	"measured_at" timestamp with time zone NOT NULL,
	CONSTRAINT "metric_day_reports_key" PRIMARY KEY("post_variant_id","metric","platform_day","measured_at"),
	CONSTRAINT "metric_day_reports_metric_known" CHECK ("metric_day_reports"."metric" in ('views', 'likes', 'comments'))
);
--> statement-breakpoint
ALTER TABLE "metric_day_reports" ADD CONSTRAINT "metric_day_reports_variant_of_this_workspace" FOREIGN KEY ("workspace_id","post_variant_id") REFERENCES "public"."post_variants"("workspace_id","id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
-- From here on, we wrote it ourselves. Drizzle has no words for a rule about changing a row.
--
-- The rule from 0008 is for this table too. It always gave "metric_snapshots_only_add" as its name. Now it
-- gives the name of the trigger that called it (TG_NAME), and for metric_snapshots that is the same one.
CREATE OR REPLACE FUNCTION "refuse_to_change_a_count"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	RAISE EXCEPTION 'A count is never changed. Add a new row instead.'
		USING ERRCODE = 'restrict_violation', CONSTRAINT = TG_NAME;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "metric_day_reports_only_add" BEFORE UPDATE ON "metric_day_reports"
	FOR EACH STATEMENT EXECUTE FUNCTION "refuse_to_change_a_count"();
