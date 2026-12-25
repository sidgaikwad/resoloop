import type { WorkspaceId } from "@resoloop/core/ids";
import { expect, test } from "vitest";
import type { WorkspaceStore } from "../domain/workspace.ts";
import { listWorkspaces } from "./list-workspaces.ts";

// A store that already holds some workspaces, the newest first: W5 W4 W3 W2 W1.
// It also remembers how many rows it was asked for.
function storeWith(howMany: number) {
  const all = Array.from({ length: howMany }, (_, index) => {
    const number = howMany - index;
    return { id: `id-${number}` as WorkspaceId, name: `W${number}` };
  });
  const askedFor: number[] = [];

  const store: WorkspaceStore = {
    async add() {
      throw new Error("Nobody should add one here.");
    },
    async list(count, after) {
      askedFor.push(count);
      const start = after ? all.findIndex(({ id }) => id === after) + 1 : 0;
      return all.slice(start, start + count);
    },
  };
  return { store, all, askedFor };
}

const names = (page: { items: { name: string }[] }) =>
  page.items.map(({ name }) => name);

test("gives one page, and the bookmark for the next one", async () => {
  const { store } = storeWith(5);

  const page = await listWorkspaces(store, { limit: 2 });

  expect(names(page)).toEqual(["W5", "W4"]);
  expect(page.next).toBe("id-4");
});

test("goes on behind the bookmark", async () => {
  const { store } = storeWith(5);

  const page = await listWorkspaces(store, {
    limit: 2,
    after: "id-4" as WorkspaceId,
  });

  expect(names(page)).toEqual(["W3", "W2"]);
});

test("says so when a full page is also the last one", async () => {
  const { store } = storeWith(4);

  const page = await listWorkspaces(store, {
    limit: 2,
    after: "id-3" as WorkspaceId,
  });

  // Two fit on the page and two were left. Without the one extra row we ask for,
  // we would promise a next page that turns out to be empty.
  expect(names(page)).toEqual(["W2", "W1"]);
  expect(page.next).toBeNull();
});

test("an empty list is one empty page", async () => {
  const { store } = storeWith(0);

  expect(await listWorkspaces(store)).toEqual({ items: [], next: null });
});

test("walks through every page without a repeat or a gap", async () => {
  const { store, all } = storeWith(7);
  const seen: string[] = [];

  let after: WorkspaceId | null = null;
  do {
    const page = await listWorkspaces(store, { limit: 3, after });
    seen.push(...names(page));
    after = page.next;
  } while (after);

  expect(seen).toEqual(all.map(({ name }) => name));
});

test("gives 20 when nobody says how many", async () => {
  const { store } = storeWith(30);

  expect((await listWorkspaces(store)).items).toHaveLength(20);
});

test("refuses to give more than 100 at a time, and reads nothing", async () => {
  const { store, askedFor } = storeWith(5);

  await expect(listWorkspaces(store, { limit: 101 })).rejects.toThrow();
  expect(askedFor).toEqual([]);
});
