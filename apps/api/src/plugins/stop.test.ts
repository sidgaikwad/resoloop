import { setTimeout } from "node:timers/promises";
import Fastify from "fastify";
import { expect, test } from "vitest";
import { buildTestApp } from "../test-app.ts";
import { earlyErrors } from "./errors.ts";
import { addCleanStop } from "./stop.ts";

// fetch keeps its connection open after an answer, the same as a browser does.
// If the app waits for that connection, these tests run out of time.
const options = { timeout: 3000 };

test("stops as soon as the last answer is out", options, async () => {
  const app = await buildTestApp();
  const started = Promise.withResolvers<void>();
  app.get("/slow", { schema: { hide: true } }, async () => {
    started.resolve();
    await setTimeout(50);
    return "all of it";
  });
  const address = await app.listen({ port: 0 });

  const answer = fetch(`${address}/slow`);
  await started.promise;
  await app.close();

  expect(await (await answer).text()).toBe("all of it");
});

test("lets a slow visitor finish a big answer", options, async () => {
  const app = Fastify();
  addCleanStop(app);
  const big = "x".repeat(20_000_000);
  app.get("/big", () => big);
  const address = await app.listen({ port: 0 });

  // The first part is here. The visitor reads the rest while we are stopping.
  const response = await fetch(`${address}/big`);
  const stopped = app.close();
  await setTimeout(50);

  expect(await response.text()).toHaveLength(big.length);
  await stopped;
});

test(
  "does not wait forever for an answer that never ends",
  options,
  async () => {
    const app = Fastify();
    addCleanStop(app, { longestWait: 100 });
    const started = Promise.withResolvers<void>();
    app.get("/stuck", () => {
      started.resolve();
      return new Promise(() => {});
    });
    const address = await app.listen({ port: 0 });

    const answer = fetch(`${address}/stuck`);
    const failed = expect(answer).rejects.toThrow();
    await started.promise;
    await app.close();

    await failed;
  },
);

test("tells new visitors that we are leaving", options, async () => {
  const app = Fastify(earlyErrors);
  addCleanStop(app);
  const started = Promise.withResolvers<void>();
  const finish = Promise.withResolvers<string>();
  app.get("/slow", () => {
    started.resolve();
    return finish.promise;
  });
  app.get("/more", () => "never reached");
  const address = await app.listen({ port: 0 });

  // One visitor is still waiting for an answer, so the app cannot stop yet.
  const slow = fetch(`${address}/slow`);
  await started.promise;
  const stopped = app.close();
  const more = await fetch(`${address}/more`);
  finish.resolve("all of it");

  expect(more.status).toBe(503);
  expect(await more.json()).toMatchObject({ type: "/problems/stopping" });
  expect(await (await slow).text()).toBe("all of it");
  await stopped;
});
