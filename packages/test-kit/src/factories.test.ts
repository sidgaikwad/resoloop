import { afterAll, beforeAll, expect, test } from "vitest";
import { createTestDatabase } from "./database.ts";
import { makeWorkspace } from "./factories.ts";

let testDatabase: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase.close());

test("make a workspace without choosing any values", async () => {
  const workspace = await makeWorkspace(testDatabase.db);

  expect(workspace.name).toBe("Test workspace");
  expect(workspace.createdAt).toBeInstanceOf(Date);
});

test("use the values the test chose", async () => {
  const workspace = await makeWorkspace(testDatabase.db, { name: "Acme" });

  expect(workspace.name).toBe("Acme");
});

test("the database refuses a workspace with an empty name", async () => {
  await expect(
    makeWorkspace(testDatabase.db, { name: "  " }),
  ).rejects.toMatchObject({
    cause: { constraint: "workspaces_name_not_empty" },
  });
});
