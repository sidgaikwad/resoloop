import { workspaces } from "@resoloop/db/schema/workspaces";
import { sql } from "drizzle-orm";
import { expect, test } from "vitest";
import { createTestDatabase } from "./database.ts";

// Each test makes two databases and removes them, which is slow when the disk is busy.
const options = { timeout: 30_000 };

test(
  "each test database is empty and separate from the others",
  options,
  async () => {
    const first = await createTestDatabase();
    const second = await createTestDatabase();

    await first.db.insert(workspaces).values({ name: "Only in the first" });

    expect(await first.db.$count(workspaces)).toBe(1);
    expect(await second.db.$count(workspaces)).toBe(0);

    await first.close();
    await second.close();
  },
);

test("a test database is gone after you close it", options, async () => {
  const first = await createTestDatabase();
  const second = await createTestDatabase();
  const { rows } = await first.db.execute<{ name: string }>(
    sql`select current_database() as name`,
  );

  await first.close();

  const left = await second.db.execute(
    sql`select 1 from pg_database where datname = ${rows[0]?.name}`,
  );
  expect(left.rows).toEqual([]);

  await second.close();
});
