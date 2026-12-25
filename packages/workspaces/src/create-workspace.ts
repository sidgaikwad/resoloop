import type { Database } from "@resoloop/db/client";
import { workspaces } from "@resoloop/db/schema/workspaces";

// Makes a workspace and saves it.
//
// It takes a name and nothing else, so no caller can choose the id or the date.
// It trusts the name it gets: the API checks it first, with the rule in
// @resoloop/validators, and the database refuses an empty one.
export async function createWorkspace(
  db: Database,
  { name }: { name: string },
) {
  const [workspace] = await db
    .insert(workspaces)
    .values({ name })
    .returning({ id: workspaces.id, name: workspaces.name });

  // Saving one row always gives one row back, but TypeScript cannot know that.
  if (!workspace) throw new Error("The new workspace did not come back.");
  return workspace;
}
