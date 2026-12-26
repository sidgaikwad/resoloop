import { randomUUID } from "node:crypto";
import { jobs } from "@resoloop/db/schema/jobs";
import { workspaces } from "@resoloop/db/schema/workspaces";
import { createTestDatabase } from "@resoloop/test-kit/database";
import type { Job } from "@resoloop/validators/job";
import { afterAll, expect, test, vi } from "vitest";
import { buildTestApp } from "../test-app.ts";

const testDatabase = await createTestDatabase();
const { db } = testDatabase;
const app = await buildTestApp(testDatabase.url);
afterAll(async () => {
  await app.close();
  await testDatabase.close();
});

function importWorkspaces(names: string[], key: string = randomUUID()) {
  return app.inject({
    method: "POST",
    url: "/v1/workspaces/imports",
    headers: { "idempotency-key": key },
    payload: { names },
  });
}

const cancel = (id: string) =>
  app.inject({ method: "POST", url: `/v1/jobs/${id}/cancel` });

// Asks again and again, the way a page with a progress bar does.
function waitUntilFinished(address: string) {
  return vi.waitFor(async () => {
    const job = (await app.inject({ url: address })).json<Job>();
    expect(job.status).toBe("finished");
    return job;
  });
}

test("answers with a job, and then makes every workspace", async () => {
  const response = await importWorkspaces(["  Acme ", "Bolt", "Cord"]);

  expect(response.statusCode).toBe(202);
  const job = response.json<Job>();
  expect(job).toEqual({ id: job.id, status: "waiting", done: 0, total: 3 });
  expect(response.headers.location).toBe(`/v1/jobs/${job.id}`);

  expect(await waitUntilFinished(`/v1/jobs/${job.id}`)).toEqual({
    id: job.id,
    status: "finished",
    done: 3,
    total: 3,
  });
  const saved = await db.select().from(workspaces);
  expect(saved.map(({ name }) => name).sort()).toEqual([
    "Acme",
    "Bolt",
    "Cord",
  ]);
});

test("starts one job when the same click arrives twice", async () => {
  const key = randomUUID();
  const before = await db.$count(workspaces);

  const first = await importWorkspaces(["Once", "Only"], key);
  const again = await importWorkspaces(["Once", "Only"], key);

  expect(again.statusCode).toBe(202);
  expect(again.json()).toEqual(first.json());
  expect(again.headers["idempotent-replayed"]).toBe("true");
  await waitUntilFinished(`/v1/jobs/${first.json<Job>().id}`);
  expect(await db.$count(workspaces)).toBe(before + 2);
});

test("says which name is wrong, and starts nothing", async () => {
  const before = await db.$count(jobs);

  const response = await importWorkspaces(["Acme", " ", "Cord"]);

  expect(response.statusCode).toBe(400);
  expect(response.json()).toMatchObject({
    type: "/problems/invalid-input",
    fields: [{ field: "names/1", message: "Write a name." }],
  });
  expect(await db.$count(jobs)).toBe(before);
});

test("stops an import halfway, and keeps what was made", async () => {
  const before = await db.$count(workspaces);
  const names = Array.from({ length: 1000 }, (_, i) => `Client ${i}`);
  const { id } = (await importWorkspaces(names)).json<Job>();
  await vi.waitFor(async () => {
    const job = (await app.inject({ url: `/v1/jobs/${id}` })).json<Job>();
    expect(job.status).toBe("working");
  });

  const response = await cancel(id);

  expect(response.statusCode).toBe(200);
  const job = response.json<Job>();
  expect(job).toMatchObject({ id, status: "cancelled", total: 1000 });
  expect(job.done).toBeLessThan(1000);

  // The next import starts at once, and nothing more came from the one we stopped.
  const next = (await importWorkspaces(["Next"])).json<Job>();
  await waitUntilFinished(`/v1/jobs/${next.id}`);
  expect(await db.$count(workspaces)).toBe(before + job.done + 1);
});

test("says that a job was finished when the cancel came too late", async () => {
  const { id } = (await importWorkspaces(["Quick"])).json<Job>();
  await waitUntilFinished(`/v1/jobs/${id}`);

  const response = await cancel(id);

  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({ status: "finished", done: 1 });
});

test("says so when there is no such job", async () => {
  const noSuchId = randomUUID();
  const answers = [
    await app.inject({ url: `/v1/jobs/${noSuchId}` }),
    await cancel(noSuchId),
  ];

  for (const response of answers) {
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({
      type: "/problems/not-found",
      detail: "There is no job with this id.",
    });
  }
});

test("says so when the id is not an id", async () => {
  const response = await app.inject({ url: "/v1/jobs/12" });

  expect(response.statusCode).toBe(400);
  expect(response.json()).toMatchObject({
    fields: [{ field: "id", message: "This is not the id of a job." }],
  });
});
