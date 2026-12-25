import type { Database } from "@resoloop/db/client";
import { workspaceTable } from "./adapters/workspace-table.ts";
import { createWorkspace } from "./application/create-workspace.ts";

// The front door of this folder. package.json points at this file and at nothing else,
// so other folders can only use what is listed here.
// Everything else in this folder may change without breaking anyone outside it.
//
// The three layers are also joined here: the database goes to the adapter, and the
// adapter goes to the steps. The caller sees none of that, only what it can do:
//
//   const workspaces = workspacesOn(app.db);
//   await workspaces.create({ name: "Acme" });
export function workspacesOn(db: Database) {
  const store = workspaceTable(db);

  return {
    create: (input: { name: string }) => createWorkspace(store, input),
  };
}
