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
    url: "/v1/workspaces",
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

test("sends the id and the name, and no other column of the table", async () => {
  const made = await makeWorkspace({ name: "Two fields" });
  const list = await app.inject({ url: "/v1/workspaces?limit=1" });

  const [row] = await testDatabase.db.select().from(workspaces).limit(1);
  expect(Object.keys(row ?? {})).toContain("createdAt");
  const { id } = made.json<Workspace>();
  expect(made.json()).toEqual({ id, name: "Two fields" });
  expect(list.json()).toMatchObject({ items: [{ id, name: "Two fields" }] });
  expect(list.body).not.toContain("createdAt");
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

type Page = { items: Workspace[]; nextCursor: string | null };

// One page of the list. "query" is what follows the address, such as "?limit=2".
async function listWorkspaces(query = "") {
  const response = await app.inject({ url: `/v1/workspaces${query}` });
  return { response, page: response.json<Page>() };
}

test("lists a page at a time, the newest first", async () => {
  for (const name of ["One", "Two", "Three"]) await makeWorkspace({ name });

  const first = await listWorkspaces("?limit=2");
  const cursor = first.page.nextCursor ?? "";
  const second = await listWorkspaces(`?limit=2&cursor=${cursor}`);

  expect(first.response.statusCode).toBe(200);
  expect(first.page.items.map(({ name }) => name)).toEqual(["Three", "Two"]);
  expect(second.page.items[0]?.name).toBe("One");
});

test("shows each one once, even when one is made between two pages", async () => {
  const saved = await testDatabase.db.select().from(workspaces);
  const seen: string[] = [];

  let cursor: string | null = "";
  while (cursor !== null) {
    const { page } = await listWorkspaces(
      cursor ? `?limit=3&cursor=${cursor}` : "?limit=3",
    );
    seen.push(...page.items.map(({ id }) => id));
    cursor = page.nextCursor;
    // While we read, someone else makes a workspace.
    await makeWorkspace({ name: "Late" });
  }

  // No repeat, and no gap: all that were there when we started, and nothing else.
  // The late ones sit above the place where we started.
  expect(seen.toSorted()).toEqual(saved.map(({ id }) => id).toSorted());
});

test("gives 20 when you do not say how many", async () => {
  const many = Array.from({ length: 25 }, (_, index) => ({
    name: `W${index}`,
  }));
  await testDatabase.db.insert(workspaces).values(many);

  const { page } = await listWorkspaces();

  expect(page.items).toHaveLength(20);
  expect(page.nextCursor).toEqual(expect.any(String));
});

const HAND_IT_BACK = "Send the nextCursor of the page before, unchanged.";

test.each([
  ["a cursor it did not make", "?cursor=hello", "cursor", HAND_IT_BACK],
  ["an empty cursor", "?cursor=", "cursor", HAND_IT_BACK],
  ["more than 100", "?limit=101", "limit", "Ask for at most 100 at a time."],
  ["a limit that is a word", "?limit=all", "limit", "Write a number."],
])(
  "refuses %s, and says which part to change",
  async (_, query, field, message) => {
    const { response } = await listWorkspaces(query);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      type: "/problems/invalid-input",
      title: "Something you sent needs a change.",
      status: 400,
      fields: [{ field, message }],
    });
  },
);
