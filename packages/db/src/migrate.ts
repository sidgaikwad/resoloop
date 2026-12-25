import { fileURLToPath } from "node:url";
import { readSettings } from "@resoloop/env";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { connectToDatabase } from "./client.ts";

const MIGRATIONS = fileURLToPath(new URL("../migrations", import.meta.url));

// Runs every SQL file in migrations that this database has not seen yet, in order.
// The database remembers which ones it has, so running this twice is safe.
export async function migrateDatabase(url: string) {
  // 0 means no limit. Changing a big table can take minutes, and that is fine.
  const { db, close } = connectToDatabase(url, { longestQuery: 0 });
  try {
    await migrate(db, { migrationsFolder: MIGRATIONS });
  } finally {
    await close();
  }
}

// Only when you run this file yourself: pnpm db:migrate
if (import.meta.main) {
  await migrateDatabase(readSettings().DATABASE_DIRECT_URL);
  console.log("The database is up to date.");
}
