import { createServer } from "node:net";
import { createTestDatabase } from "@resoloop/test-kit/database";
import { expect, test } from "vitest";
import { buildTestApp } from "../test-app.ts";

const notReady = {
  type: "/problems/not-ready",
  title: "The database does not answer.",
  status: 503,
};

// It makes a database and removes it, which is slow when the disk is busy.
const options = { timeout: 30_000 };

test("is ready when the database answers", options, async () => {
  const testDatabase = await createTestDatabase();
  const app = await buildTestApp(testDatabase.url);

  const response = await app.inject("/ready");

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({ status: "ready" });
  await app.close();
  await testDatabase.close();
});

test("is alive but not ready when there is no database", async () => {
  const app = await buildTestApp();

  const alive = await app.inject("/health");
  const ready = await app.inject("/ready");

  expect(alive.statusCode).toBe(200);
  expect(ready.statusCode).toBe(503);
  expect(ready.json()).toEqual(notReady);
});

test("says so within 3 seconds when the database is silent", async () => {
  // It picks up the phone, and then says nothing.
  const silent = createServer();
  await new Promise<void>((done) => silent.listen(0, "127.0.0.1", done));
  const { port } = silent.address() as { port: number };
  const app = await buildTestApp(`postgres://a:b@127.0.0.1:${port}/c`);

  const start = Date.now();
  const response = await app.inject("/ready");

  expect(response.json()).toEqual(notReady);
  expect(Date.now() - start).toBeLessThan(3000);
  silent.close();
});
