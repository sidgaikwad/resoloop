import { workspaces } from "@resoloop/db/schema/workspaces";
import { createTestDatabase } from "@resoloop/test-kit/database";
import type { Workspace } from "@resoloop/validators/workspace";
import { afterAll, expect, test } from "vitest";
import { buildTestApp } from "../test-app.ts";

const testDatabase = await createTestDatabase();
const app = await buildTestApp(testDatabase.url);
afterAll(async () => {
  await app.close();
  await testDatabase.close();
});

function makeWorkspace(payload?: object) {
  return app.inject({
    method: "POST",
    url: "/workspaces",
    ...(payload && { payload }),
  });
}

test("makes a workspace and saves it", async () => {
  const response = await makeWorkspace({ name: "  Acme " });

  expect(response.statusCode).toBe(201);
  const made = response.json<Workspace>();
  expect(made.name).toBe("Acme");
  expect(await testDatabase.db.select().from(workspaces)).toMatchObject([made]);
});

test("says which field is wrong, and saves nothing", async () => {
  const before = await testDatabase.db.$count(workspaces);

  const response = await makeWorkspace({ name: "" });

  expect(response.statusCode).toBe(400);
  expect(response.json()).toEqual({
    type: "/problems/invalid-input",
    title: "Something you sent needs a change.",
    status: 400,
    fields: [{ field: "name", message: "Write a name." }],
  });
  expect(await testDatabase.db.$count(workspaces)).toBe(before);
});

test("answers clearly when you send nothing at all", async () => {
  const response = await makeWorkspace();

  expect(response.statusCode).toBe(400);
  expect(response.json()).toMatchObject({
    type: "/problems/invalid-input",
    fields: [{ field: "body" }],
  });
});

test("never lets you pick the id", async () => {
  const id = "00000000-0000-4000-8000-000000000001";

  const response = await makeWorkspace({ id, name: "Mine" });

  expect(response.statusCode).toBe(201);
  expect(response.json<Workspace>().id).not.toBe(id);
});
