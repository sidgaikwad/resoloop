import { randomUUID } from "node:crypto";
import { connectToDatabase } from "@resoloop/db/client";
import { migrateDatabase } from "@resoloop/db/migrate";
import { readSettings } from "@resoloop/env";
import { sql } from "drizzle-orm";

// Makes a new, empty Postgres database with every table in it, just for one test file.
// Tests can run side by side, and never touch the data you work with.
//
//   const { db, close } = await createTestDatabase();
//   afterAll(close);
export async function createTestDatabase() {
  const mainUrl = readSettings().DATABASE_DIRECT_URL;
  const name = `test_${randomUUID().replaceAll("-", "")}`;

  const dropDatabase = () => runOnServer(mainUrl, `drop database ${name}`);

  await runOnServer(mainUrl, `create database ${name}`);

  const url = new URL(mainUrl);
  url.pathname = `/${name}`;
  try {
    await migrateDatabase(url.href);
  } catch (error) {
    await dropDatabase();
    throw error;
  }
  const { db, close } = connectToDatabase(url.href);

  return {
    db,
    // For code that opens its own connection, such as the API.
    url: url.href,
    async close() {
      await close();
      await dropDatabase();
    },
  };
}

async function runOnServer(url: string, command: string) {
  // No time limit of our own. Before Postgres removes a database, it writes everything it
  // has to the disk. That takes a second, and longer than 5 when all tests run at once.
  // Vitest has a limit already: 10 seconds to clean up.
  const { db, close } = connectToDatabase(url, { longestQuery: 0 });
  try {
    await db.execute(sql.raw(command));
  } catch (cause) {
    throw new Error(
      "Could not use the database. Is it running? Try: pnpm infra:start",
      { cause },
    );
  } finally {
    await close();
  }
}
