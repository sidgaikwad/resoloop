import { setTimeout } from "node:timers/promises";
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

test("a question that takes too long fails, instead of waiting forever", async () => {
  const { db, close } = connectToDatabase(testDatabase.url, {
    longestQuery: 100,
  });

  await expect(db.execute("select pg_sleep(1)")).rejects.toThrow();
  await close();
});
