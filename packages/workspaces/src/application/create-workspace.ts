import {
  cleanWorkspaceName,
  type WorkspaceStore,
} from "../domain/workspace.ts";

// The application: what you can do with this topic, step by step.
// It decides what happens and in which order. It does not know where workspaces
// are kept: it is handed a store, and uses it.
//
// It takes a name and nothing else, so no caller can choose the id or the date.
export async function createWorkspace(
  store: WorkspaceStore,
  input: { name: string },
) {
  const name = cleanWorkspaceName(input.name);

  return store.add(name);
}
