import { workspaces } from "@resoloop/db/schema/workspaces";
import { createTestDatabase } from "@resoloop/test-kit/database";
import { eq } from "drizzle-orm";
import { afterAll, expect, test } from "vitest";
import { workspaceTable } from "./workspace-table.ts";

const testDatabase = await createTestDatabase();
afterAll(() => testDatabase.close());

test("keeps a workspace in the database, which gives it an id", async () => {
  const workspace = await workspaceTable(testDatabase.db).add("Acme");

  const saved = await testDatabase.db.select().from(workspaces);
  expect(workspace.name).toBe("Acme");
  expect(workspace.id).toMatch(/^[0-9a-f-]{36}$/);
  expect(saved).toMatchObject([workspace]);
});

// Starts from an empty table and adds these names, the oldest first.
async function storeWith(...names: string[]) {
  await testDatabase.db.delete(workspaces);
  const store = workspaceTable(testDatabase.db);
  const added = [];
  for (const name of names) added.push(await store.add(name));
  return { store, added };
}

test("lists the newest first, and no more than asked for", async () => {
  const { store } = await storeWith("A", "B", "C", "D", "E");

  const page = await store.list(3);

  expect(page.map(({ name }) => name)).toEqual(["E", "D", "C"]);
});

test("goes on behind a bookmark, with only older ones", async () => {
  const { store, added } = await storeWith("A", "B", "C", "D", "E");
  const [oldest, , third] = added;

  const older = await store.list(3, third?.id);
  const none = await store.list(3, oldest?.id);

  expect(older.map(({ name }) => name)).toEqual(["B", "A"]);
  expect(none).toEqual([]);
});

test("keeps its place when the list changes between two pages", async () => {
  const { store } = await storeWith("A", "B", "C", "D", "E", "F");
  const firstPage = await store.list(3);

  // A new one arrives at the top, and one from the first page is deleted.
  await store.add("G");
  await testDatabase.db.delete(workspaces).where(eq(workspaces.name, "E"));
  const secondPage = await store.list(3, firstPage.at(-1)?.id);

  // With page numbers, the first change would show D twice,
  // and the second would hide D for good.
  expect(firstPage.map(({ name }) => name)).toEqual(["F", "E", "D"]);
  expect(secondPage.map(({ name }) => name)).toEqual(["C", "B", "A"]);
});
