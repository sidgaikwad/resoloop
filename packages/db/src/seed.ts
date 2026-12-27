import type {
  PersonId,
  SocialAccountId,
  WorkspaceId,
} from "@resoloop/core/ids";
import { readSettings } from "@resoloop/env";
import { connectToDatabase, type Database } from "./client.ts";
import { memberships } from "./schema/memberships.ts";
import { people } from "./schema/people.ts";
import { socialAccounts } from "./schema/social-accounts.ts";
import { workspaces } from "./schema/workspaces.ts";

// Always the same ids, so running this twice does not make a second one of anything.
const DEMO_STUDIO = "01900000-0000-7000-8000-000000000001" as WorkspaceId;
const BENS_OWN = "01900000-0000-7000-8000-000000000002" as WorkspaceId;
const ANA = "01900000-0000-7000-8000-000000000011" as PersonId;
const BEN = "01900000-0000-7000-8000-000000000012" as PersonId;
const CARLA = "01900000-0000-7000-8000-000000000013" as PersonId;
const INSTAGRAM = "01900000-0000-7000-8000-000000000021" as SocialAccountId;
const YOUTUBE = "01900000-0000-7000-8000-000000000022" as SocialAccountId;
const X = "01900000-0000-7000-8000-000000000023" as SocialAccountId;

// Pretend data, so every screen has something to show.
// Posts and 90 days of numbers join it when their tables exist. pretend.ts makes them already.
export async function seedDatabase(db: Database) {
  await db
    .insert(workspaces)
    .values([
      { id: DEMO_STUDIO, name: "Demo Studio" },
      { id: BENS_OWN, name: "Ben's own" },
    ])
    .onConflictDoNothing();

  await db
    .insert(people)
    .values([
      { id: ANA, name: "Ana" },
      { id: BEN, name: "Ben" },
      { id: CARLA, name: "Carla" },
    ])
    .onConflictDoNothing();

  // Ben is in both, with another role in each.
  await db
    .insert(memberships)
    .values([
      { workspaceId: DEMO_STUDIO, personId: ANA, role: "owner" },
      { workspaceId: DEMO_STUDIO, personId: BEN, role: "editor" },
      { workspaceId: DEMO_STUDIO, personId: CARLA, role: "viewer" },
      { workspaceId: BENS_OWN, personId: BEN, role: "owner" },
    ])
    .onConflictDoNothing();

  // The accounts do not exist, so nothing can be posted there. One needs to connect again, so
  // we see how that looks.
  const demo = { workspaceId: DEMO_STUDIO, handle: "demo.studio", scopes: [] };
  await db
    .insert(socialAccounts)
    .values([
      {
        ...demo,
        id: INSTAGRAM,
        platform: "instagram",
        platformUserId: "pretend-instagram",
      },
      {
        ...demo,
        id: YOUTUBE,
        platform: "youtube",
        platformUserId: "pretend-youtube",
      },
      {
        ...demo,
        id: X,
        platform: "x",
        platformUserId: "pretend-x",
        status: "needs_reconnect",
      },
    ])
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
