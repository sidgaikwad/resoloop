import type { Database } from "@resoloop/db/client";
import { workspaces } from "@resoloop/db/schema/workspaces";
import type { WorkspaceStore } from "../domain/workspace.ts";

// An adapter: the part that talks to the outside. This one keeps workspaces in
// Postgres, and it is the only file in this folder that knows the table.
// It does what the domain asked for in WorkspaceStore, and adds no rules of its own.
export function workspaceTable(db: Database): WorkspaceStore {
  return {
    async add(name) {
      const [workspace] = await db
        .insert(workspaces)
        .values({ name })
        .returning({ id: workspaces.id, name: workspaces.name });

      // Saving one row always gives one row back, but TypeScript cannot know that.
      if (!workspace) throw new Error("The new workspace did not come back.");
      return workspace;
    },
  };
}
