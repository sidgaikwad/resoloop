import type { WorkspaceId } from "@resoloop/core/ids";
import { expect, test } from "vitest";
import type { WorkspaceStore } from "../domain/workspace.ts";
import { createWorkspace } from "./create-workspace.ts";

// A store that only remembers what it was asked to keep.
// These tests need no database, and that is why the store is handed in.
function pretendStore() {
  const kept: string[] = [];
  const store: WorkspaceStore = {
    async add(name) {
      kept.push(name);
      return { id: "an-id" as WorkspaceId, name };
    },
    // Making a workspace never reads the list.
    async list() {
      throw new Error("Nobody should ask for the list here.");
    },
  };
  return { store, kept };
}

test("tidies the name before it is kept", async () => {
  const { store, kept } = pretendStore();

  const workspace = await createWorkspace(store, { name: "  Acme  " });

  expect(workspace.name).toBe("Acme");
  expect(kept).toEqual(["Acme"]);
});

test.each([
  ["an empty name", ""],
  ["a name of 500 letters", "x".repeat(500)],
  ["a name on two lines", "Ac\nme"],
])("keeps nothing when it gets %s", async (_, name) => {
  const { store, kept } = pretendStore();

  await expect(createWorkspace(store, { name })).rejects.toThrow();
  expect(kept).toEqual([]);
});
