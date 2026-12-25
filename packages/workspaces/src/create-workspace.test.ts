import { workspaces } from "@resoloop/db/schema/workspaces";
import { createTestDatabase } from "@resoloop/test-kit/database";
import { afterAll, expect, test } from "vitest";
// Through the front door, the same way other folders come in.
import { createWorkspace } from "./index.ts";

const testDatabase = await createTestDatabase();
afterAll(() => testDatabase.close());

test("makes a workspace and saves it", async () => {
  const workspace = await createWorkspace(testDatabase.db, { name: "Acme" });

  const saved = await testDatabase.db.select().from(workspaces);
  expect(workspace.name).toBe("Acme");
  expect(saved).toMatchObject([workspace]);
});

test("takes the name and nothing else", async () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const more = { name: "Mine", id, createdAt: new Date(0) };

  const workspace = await createWorkspace(testDatabase.db, more);

  expect(workspace.id).not.toBe(id);
});
