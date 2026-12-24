import type { Database } from "@resoloop/db/client";
import { workspaces } from "@resoloop/db/schema/workspaces";

// Saves a workspace in one line. Pass only the values your test cares about:
//
//   const workspace = await makeWorkspace(db, { name: "Acme" });
export async function makeWorkspace(
  db: Database,
  values: Partial<typeof workspaces.$inferInsert> = {},
) {
  const [workspace] = await db
    .insert(workspaces)
    .values({ name: "Test workspace", ...values })
    .returning();

  if (!workspace)
    throw new Error("The database did not return the new workspace.");
  return workspace;
}
