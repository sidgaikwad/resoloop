import { workspaces } from "@resoloop/db/schema/workspaces";
import { createTestDatabase } from "@resoloop/test-kit/database";
import { afterAll, expect, test } from "vitest";
// Through the front door, the same way other folders come in.
import { workspacesOn } from "./index.ts";

const testDatabase = await createTestDatabase();
afterAll(() => testDatabase.close());

test("makes a workspace, with the three layers joined", async () => {
  const made = await workspacesOn(testDatabase.db).create({ name: " Acme " });

  const saved = await testDatabase.db.select().from(workspaces);
  expect(made.name).toBe("Acme");
  expect(saved).toMatchObject([made]);
});

test("takes the name and nothing else", async () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const more = { name: "Mine", id, createdAt: new Date(0) };

  const made = await workspacesOn(testDatabase.db).create(more);

  expect(made.id).not.toBe(id);
});

test("refuses a bad name from any caller, and saves nothing", async () => {
  const before = await testDatabase.db.$count(workspaces);

  const made = workspacesOn(testDatabase.db).create({ name: "x".repeat(500) });

  await expect(made).rejects.toThrow();
  expect(await testDatabase.db.$count(workspaces)).toBe(before);
});

test("lists a page at a time, the newest first", async () => {
  const workspaces = workspacesOn(testDatabase.db);
  for (const name of ["One", "Two", "Three"]) await workspaces.create({ name });

  const first = await workspaces.list({ limit: 2 });
  const second = await workspaces.list({ limit: 2, after: first.next });

  expect(first.items.map(({ name }) => name)).toEqual(["Three", "Two"]);
  expect(second.items[0]?.name).toBe("One");
});
