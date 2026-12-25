import { workspaces } from "@resoloop/db/schema/workspaces";
import { createTestDatabase } from "@resoloop/test-kit/database";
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
