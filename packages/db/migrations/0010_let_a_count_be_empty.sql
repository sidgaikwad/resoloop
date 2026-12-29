-- From now on a count may be empty: the platform answered, but without a number. The counts that are
-- there already stay as they are.
ALTER TABLE "metric_snapshots" ALTER COLUMN "value" DROP NOT NULL;