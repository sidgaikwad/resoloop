import type { Database } from "@resoloop/db/client";
import { workspaces } from "@resoloop/db/schema/workspaces";
import { desc, lt } from "drizzle-orm";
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

    async list(count, after) {
      return (
        db
          .select({ id: workspaces.id, name: workspaces.name })
          .from(workspaces)
          // "Only the ones older than the bookmark." An id starts with the time it
          // was made, so a smaller id is an older workspace. No bookmark, no condition.
          .where(after ? lt(workspaces.id, after) : undefined)
          // The newest first. An id never repeats and never changes, so every
          // workspace keeps its place in this order, whatever is added or deleted.
          .orderBy(desc(workspaces.id))
          .limit(count)
      );
    },
  };
}
