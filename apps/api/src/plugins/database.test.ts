import { setImmediate, setTimeout } from "node:timers/promises";
import { connectToDatabase } from "@resoloop/db/client";
import { workspaces } from "@resoloop/db/schema/workspaces";
import { createTestDatabase } from "@resoloop/test-kit/database";
import { makeWorkspace } from "@resoloop/test-kit/factories";
import Fastify from "fastify";
import { afterAll, beforeAll, expect, test } from "vitest";
import { addDatabase } from "./database.ts";

let testDatabase: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
  await makeWorkspace(testDatabase.db);
});
afterAll(() => testDatabase.close());

test("a group of routes can use the database", async () => {
  const app = Fastify();
  addDatabase(app, testDatabase.url);
  app.register(async (group) => {
    group.get("/count", () => group.db.$count(workspaces));
  });

  const response = await app.inject("/count");

  expect(response.json()).toBe(1);
  await app.close();
});

test("the last request gets its answer before the connection closes", async () => {
  const app = Fastify();
  addDatabase(app, testDatabase.url);
  const started = Promise.withResolvers<void>();
  app.get("/slow", async () => {
    started.resolve();
    await setTimeout(100);
    return app.db.$count(workspaces);
  });
  const address = await app.listen({ port: 0 });

  // Hang up after the answer. How the API treats a line that stays open is not tested here.
  const answer = fetch(`${address}/slow`, { headers: { connection: "close" } });
  await started.promise;
  await app.close();

  expect(await (await answer).json()).toBe(1);
  await expect(app.db.$count(workspaces)).rejects.toThrow();
});

test("fifty questions at once share at most ten connections", async () => {
  const { db, close } = connectToDatabase(testDatabase.url);

  // Each one stays busy for a moment, so they really need the connections at the same time.
  const answers = await Promise.all(
    Array.from({ length: 50 }, () =>
      db.execute("select pg_backend_pid() as id, pg_sleep(0.01)"),
    ),
  );

  // All fifty got here, so the ones that found no free connection waited and did not fail.
  const used = new Set(answers.map(({ rows }) => rows[0]?.id));
  expect(used.size).toBeGreaterThan(1);
  expect(used.size).toBeLessThanOrEqual(10);
  await close();
});

test("a question that takes too long fails, instead of waiting forever", async () => {
  const { db, close } = connectToDatabase(testDatabase.url, {
    longestQuery: 100,
  });

  await expect(db.execute("select pg_sleep(1)")).rejects.toThrow();
  await close();
});

test("a transaction that starts too late gives its connection back", async () => {
  const { db, close } = connectToDatabase(testDatabase.url, {
    longestQuery: 1000,
  });
  await db.$count(workspaces);

  const transaction = db.transaction((tx) => tx.$count(workspaces));
  const failed = expect(transaction).rejects.toThrow();
  // Now "begin" is on its way. Postgres answers at once, but we are busy for longer than
  // we are willing to wait, the same as a laptop that falls asleep at this moment.
  await setImmediate();
  const end = performance.now() + 1050;
  while (performance.now() < end);
  await failed;

  // The next one must not get the half-open transaction. What it saves would be lost.
  await makeWorkspace(db);
  expect(await testDatabase.db.$count(workspaces)).toBe(2);
  // This waits for every connection that is lent out. If one was forgotten, it never ends.
  await close();
});

test("a connection that breaks during a transaction does not stop the app", async () => {
  const { db, close } = connectToDatabase(testDatabase.url);

  const transaction = db.transaction(async (tx) => {
    const { rows } = await tx.execute("select pg_backend_pid() as id");
    await testDatabase.db.execute(
      `select pg_terminate_backend(${String(rows[0]?.id)})`,
    );
    // Nobody asks anything when the bad news arrives.
    await setTimeout(50);
    return tx.$count(workspaces);
  });

  await expect(transaction).rejects.toThrow();
  await expect(db.$count(workspaces)).resolves.toBeGreaterThan(0);
  await close();
});

test("a transaction that goes well keeps its connection for the next one", async () => {
  const { db, close } = connectToDatabase(testDatabase.url);
  const whichConnection = () =>
    db.transaction(async (tx) => {
      const { rows } = await tx.execute("select pg_backend_pid() as id");
      return rows[0]?.id;
    });

  expect(await whichConnection()).toBe(await whichConnection());
  await close();
});
