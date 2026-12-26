import type { WorkspaceId } from "@resoloop/core/ids";
import { readSettings } from "@resoloop/env";
import { connectToDatabase, type Database } from "./client.ts";
import { workspaces } from "./schema/workspaces.ts";

// Always the same id, so running this twice does not make a second one.
const DEMO_WORKSPACE = "01900000-0000-7000-8000-000000000001" as WorkspaceId;

// Pretend data, so every screen has something to show.
// Posts and 90 days of numbers join it when their tables exist. pretend.ts makes them already.
export async function seedDatabase(db: Database) {
  await db
    .insert(workspaces)
    .values({ id: DEMO_WORKSPACE, name: "Demo Studio" })
    .onConflictDoNothing();
}

// Only when you run this file yourself: pnpm db:seed
if (import.meta.main) {
  const url = readSettings().DATABASE_URL;

  // Pretend data must never reach real customers.
  if (new URL(url).hostname !== "localhost") {
    throw new Error("Pretend data is only for a database on this computer.");
  }

  const { db, close } = connectToDatabase(url);
  try {
    await seedDatabase(db);
  } finally {
    await close();
  }
  console.log("Added the pretend data.");
}
