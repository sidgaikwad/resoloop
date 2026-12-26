import { setTimeout } from "node:timers/promises";
import { workspaces } from "@resoloop/db/schema/workspaces";
import { jobsOn } from "@resoloop/jobs";
import { createTestDatabase } from "@resoloop/test-kit/database";
import Fastify from "fastify";
import { afterAll, expect, test, vi } from "vitest";
import { buildTestApp } from "../test-app.ts";
import type { JobKind } from "../work.ts";
import { addDatabase } from "./database.ts";
import { addJobs } from "./jobs.ts";

const testDatabase = await createTestDatabase();
const { db } = testDatabase;
afterAll(() => testDatabase.close());

// Writes a job down the way a route does, but tells nobody about it.
const kind: JobKind = "import-workspaces";
const writeDown = (...names: string[]) =>
  jobsOn(db).start(
    kind,
    names.map((name) => ({ name })),
  );
const statusOf = async (job: Awaited<ReturnType<typeof writeDown>>) =>
  (await jobsOn(db).find(job.id))?.status;

test("goes on with a job that was left behind when the API stopped", async () => {
  const job = await writeDown("Left behind");

  const app = await buildTestApp(testDatabase.url);
  await app.listen({ port: 0 });

  await vi.waitFor(async () => expect(await statusOf(job)).toBe("finished"));
  await app.close();
});

test("finds a job that nobody told it about", async () => {
  const app = Fastify();
  addDatabase(app, testDatabase.url);
  addJobs(app, { pause: 20 });
  await app.listen({ port: 0 });
  // Let the look at the start pass first, because that one would find it too.
  await setTimeout(100);

  const job = await writeDown("Quiet");

  await vi.waitFor(async () => expect(await statusOf(job)).toBe("finished"));
  await app.close();
});

test("stops between two steps, and the next start does the rest", async () => {
  const before = await db.$count(workspaces);
  const names = Array.from({ length: 300 }, (_, i) => `Client ${i}`);
  const job = await writeDown(...names);

  const first = await buildTestApp(testDatabase.url);
  await first.listen({ port: 0 });
  await vi.waitFor(async () => expect(await statusOf(job)).toBe("working"));
  await first.close();

  // It stopped in the middle, and what it says is what is really there.
  const half = await jobsOn(db).find(job.id);
  expect(half?.done).toBeLessThan(300);
  expect(await db.$count(workspaces)).toBe(before + (half?.done ?? 0));

  const second = await buildTestApp(testDatabase.url);
  await second.listen({ port: 0 });
  await vi.waitFor(async () => expect(await statusOf(job)).toBe("finished"), {
    timeout: 4000,
  });
  await second.close();
  expect(await db.$count(workspaces)).toBe(before + 300);
});

test("keeps running when the database is away", async () => {
  // Nothing answers at the address this app gets.
  const app = await buildTestApp();
  const logged = vi.spyOn(app.log, "error");
  const address = await app.listen({ port: 0 });

  await vi.waitFor(() => expect(logged).toHaveBeenCalled());

  expect((await fetch(`${address}/health`)).status).toBe(200);
  await app.close();
});

test("writes in the log why a job failed", async () => {
  const app = await buildTestApp(testDatabase.url);
  const logged = vi.spyOn(app.log, "error");
  // The API's door would refuse this name. Here it is in the table already.
  const job = await writeDown("");

  app.lookForJobs();

  await vi.waitFor(async () => expect(await statusOf(job)).toBe("failed"));
  await app.close();
  expect(logged).toHaveBeenCalledWith(
    expect.objectContaining({ job: job.id }),
    "A job failed.",
  );
});
