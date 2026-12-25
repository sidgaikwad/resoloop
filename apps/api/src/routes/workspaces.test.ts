import { randomUUID } from "node:crypto";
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

// Every call is a new wish with a new key, unless the test passes its own key.
function makeWorkspace(payload?: object, key: string | null = randomUUID()) {
  return app.inject({
    method: "POST",
    url: "/workspaces",
    headers: key ? { "idempotency-key": key } : {},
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

test("makes one workspace when the same click arrives twice", async () => {
  const key = randomUUID();
  const before = await testDatabase.db.$count(workspaces);

  const first = await makeWorkspace({ name: "Once" }, key);
  const again = await makeWorkspace({ name: "Once" }, key);

  expect(again.statusCode).toBe(201);
  expect(again.json()).toEqual(first.json());
  expect(first.headers["idempotent-replayed"]).toBeUndefined();
  expect(again.headers["idempotent-replayed"]).toBe("true");
  expect(await testDatabase.db.$count(workspaces)).toBe(before + 1);
});

test("refuses a key that comes back with a different name", async () => {
  const key = randomUUID();
  await makeWorkspace({ name: "First" }, key);

  const response = await makeWorkspace({ name: "Second" }, key);

  expect(response.statusCode).toBe(422);
  expect(response.json()).toEqual({
    type: "/problems/key-reused",
    title: "This Idempotency-Key was already used for a different request.",
    status: 422,
  });
});

test("asks for a key when there is none, and saves nothing", async () => {
  const before = await testDatabase.db.$count(workspaces);

  const response = await makeWorkspace({ name: "No key" }, null);

  expect(response.statusCode).toBe(400);
  expect(response.json()).toMatchObject({
    type: "/problems/invalid-input",
    fields: [{ field: "idempotency-key" }],
  });
  expect(await testDatabase.db.$count(workspaces)).toBe(before);
});

test("takes a key in quotes, the way the standard writes it", async () => {
  const key = randomUUID();

  const quoted = await makeWorkspace({ name: "Quoted" }, `"${key}"`);
  const plain = await makeWorkspace({ name: "Quoted" }, key);

  expect(quoted.statusCode).toBe(201);
  expect(plain.headers["idempotent-replayed"]).toBe("true");
});
