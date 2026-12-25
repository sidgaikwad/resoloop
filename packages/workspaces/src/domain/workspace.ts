import type { WorkspaceId } from "@resoloop/core/ids";
import { newWorkspaceSchema } from "@resoloop/validators/workspace";

// The domain: the rules of this topic, and nothing else.
// Nothing in this folder knows about a database or the web.
// So these rules hold for every caller, and a test needs nothing but this file.

type Workspace = { id: WorkspaceId; name: string };

// What this topic needs from the outside, said in its own words:
// "somewhere that keeps workspaces". Nobody here knows that it is Postgres.
export type WorkspaceStore = {
  add(name: string): Promise<Workspace>;
  // The newest first, and never more than "count" of them.
  // With "after", the list goes on behind that workspace, with the older ones.
  list(count: number, after?: WorkspaceId): Promise<Workspace[]>;
};

// Every name passes through here before it is saved, whoever asks.
// It is the same rule the API uses at its door, so there is one rule in one place.
//
// It throws. The API has already refused a bad name politely, so a bad name that
// gets this far is a mistake in our own code, and those should be loud.
export function cleanWorkspaceName(name: string): string {
  return newWorkspaceSchema.shape.name.parse(name);
}
