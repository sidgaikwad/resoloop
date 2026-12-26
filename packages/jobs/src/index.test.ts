import { setTimeout } from "node:timers/promises";
import type { JobId } from "@resoloop/core/ids";
import type { Database } from "@resoloop/db/client";
import { workspaces } from "@resoloop/db/schema/workspaces";
import { createTestDatabase } from "@resoloop/test-kit/database";
import { makeWorkspace } from "@resoloop/test-kit/factories";
import { afterAll, afterEach, expect, test } from "vitest";
import { jobsOn, type Work } from "./index.ts";

const testDatabase = await createTestDatabase();
const { db } = testDatabase;
afterAll(() => testDatabase.close());

// Every test starts with no jobs left over from the one before.
afterEach(async () => {
  while (await jobsOn(db).doNextStep({}));
  await db.delete(workspaces);
});

// Real rows, so a test can see what was saved and what was undone.
const save = (item: unknown, tx: Database) =>
  makeWorkspace(tx, item as { name: string });
const work: Work = { save };

const items = (...names: string[]) => names.map((name) => ({ name }));
const savedNames = async () =>
  (await db.select().from(workspaces)).map(({ name }) => name).sort();

test("writes the job down, and does nothing else yet", async () => {
  const job = await jobsOn(db).start("save", items("A", "B"));

  expect(job).toEqual({ id: job.id, status: "waiting", done: 0, total: 2 });
  expect(await jobsOn(db).find(job.id)).toEqual(job);
  expect(await savedNames()).toEqual([]);
});

test("does one item with each step, and says how far it is", async () => {
  const { id } = await jobsOn(db).start("save", items("A", "B"));

  expect(await jobsOn(db).doNextStep(work)).toEqual({ id, failed: false });
  expect(await jobsOn(db).find(id)).toMatchObject({
    status: "working",
    done: 1,
  });
  expect(await savedNames()).toEqual(["A"]);

  await jobsOn(db).doNextStep(work);
  expect(await jobsOn(db).find(id)).toMatchObject({
    status: "finished",
    done: 2,
  });
  expect(await savedNames()).toEqual(["A", "B"]);

  expect(await jobsOn(db).doNextStep(work)).toBeNull();
});

test("finishes the oldest job before it starts the next one", async () => {
  const first = await jobsOn(db).start("save", items("A", "B"));
  const second = await jobsOn(db).start("save", items("C"));

  const order = [];
  for (let step; (step = await jobsOn(db).doNextStep(work));)
    order.push(step.id);

  expect(order).toEqual([first.id, first.id, second.id]);
});

test("does every item once when two copies of the app work at the same time", async () => {
  const names = Array.from({ length: 30 }, (_, i) => `Client ${i}`);
  const jobA = await jobsOn(db).start("save", items(...names.slice(0, 15)));
  const jobB = await jobsOn(db).start("save", items(...names.slice(15)));

  // Each copy goes on until both jobs are finished, also when it finds nothing for a
  // moment because the other copy holds the row.
  const isFinished = async (id: JobId) =>
    (await jobsOn(db).find(id))?.status === "finished";
  const copy = async () => {
    while (!((await isFinished(jobA.id)) && (await isFinished(jobB.id)))) {
      await jobsOn(db).doNextStep(work);
    }
  };
  await Promise.all([copy(), copy()]);

  expect(await savedNames()).toEqual(names.sort());
});

test("saves the item and the note about it together, or not at all", async () => {
  const { id } = await jobsOn(db).start("save", items("A", "B"));
  await jobsOn(db).doNextStep(work);

  // The app dies after it made B, and before the step was saved.
  await expect(
    db.transaction(async (tx) => {
      await jobsOn(tx).doNextStep(work);
      throw new Error("the app died here");
    }),
  ).rejects.toThrow("the app died here");

  expect(await savedNames()).toEqual(["A"]);
  expect(await jobsOn(db).find(id)).toMatchObject({
    status: "working",
    done: 1,
  });

  // It starts again, and goes on with B.
  await jobsOn(db).doNextStep(work);
  expect(await savedNames()).toEqual(["A", "B"]);
});

test("stops at an item that fails, and keeps what was done before it", async () => {
  const problem = new Error("B is not possible");
  const breaksAtB: Work = {
    save: async (item, tx) => {
      const saved = await save(item, tx);
      if (saved.name === "B") throw problem;
    },
  };
  const { id } = await jobsOn(db).start("save", items("A", "B", "C"));

  await jobsOn(db).doNextStep(breaksAtB);
  const step = await jobsOn(db).doNextStep(breaksAtB);

  expect(step).toEqual({ id, failed: true, error: problem });
  expect(await jobsOn(db).find(id)).toMatchObject({
    status: "failed",
    done: 1,
  });
  // B was saved and then undone. C was never tried.
  expect(await savedNames()).toEqual(["A"]);
  expect(await jobsOn(db).doNextStep(breaksAtB)).toBeNull();
});

test("fails a job that nobody knows how to do, and goes on with the next", async () => {
  const strange = await jobsOn(db).start("dance", items("A"));
  const normal = await jobsOn(db).start("save", items("B"));

  while (await jobsOn(db).doNextStep(work));

  expect(await jobsOn(db).find(strange.id)).toMatchObject({ status: "failed" });
  expect(await jobsOn(db).find(normal.id)).toMatchObject({
    status: "finished",
  });
});

test("is finished at once when there is nothing to do", async () => {
  const job = await jobsOn(db).start("save", []);

  expect(job).toMatchObject({ status: "finished", done: 0, total: 0 });
  expect(await jobsOn(db).doNextStep(work)).toBeNull();
});

test("stops a cancelled job, keeps what was done, and goes on with the next", async () => {
  const { id } = await jobsOn(db).start("save", items("A", "B", "C"));
  const next = await jobsOn(db).start("save", items("D"));
  await jobsOn(db).doNextStep(work);

  const cancelled = { id, status: "cancelled", done: 1, total: 3 };
  expect(await jobsOn(db).cancel(id)).toEqual(cancelled);
  expect(await jobsOn(db).find(id)).toEqual(cancelled);

  expect(await jobsOn(db).doNextStep(work)).toMatchObject({ id: next.id });
  expect(await jobsOn(db).doNextStep(work)).toBeNull();
  expect(await savedNames()).toEqual(["A", "D"]);
});

test("lets the item that is busy finish before it cancels", async () => {
  const { id } = await jobsOn(db).start("save", items("A", "B"));
  const busy = Promise.withResolvers<void>();
  const goOn = Promise.withResolvers<void>();
  const slow: Work = {
    save: async (item, tx) => {
      busy.resolve();
      await goOn.promise;
      return save(item, tx);
    },
  };

  const step = jobsOn(db).doNextStep(slow);
  await busy.promise;
  const cancelling = jobsOn(db).cancel(id);
  // Long enough for Postgres to have the question, and to be waiting with it.
  await setTimeout(100);
  goOn.resolve();
  await step;

  expect(await cancelling).toMatchObject({ status: "cancelled", done: 1 });
  expect(await savedNames()).toEqual(["A"]);
});

test("leaves a job that is over as it is, however often you cancel", async () => {
  const finished = await jobsOn(db).start("save", items("A"));
  await jobsOn(db).doNextStep(work);
  const failed = await jobsOn(db).start("dance", items("B"));
  await jobsOn(db).doNextStep(work);
  const cancelled = await jobsOn(db).start("save", items("C"));
  await jobsOn(db).cancel(cancelled.id);

  const statusAfter = async (id: JobId) =>
    (await jobsOn(db).cancel(id))?.status;
  expect(await statusAfter(finished.id)).toBe("finished");
  expect(await statusAfter(failed.id)).toBe("failed");
  expect(await statusAfter(cancelled.id)).toBe("cancelled");
});

test("gives nothing for a job that does not exist", async () => {
  const id = "00000000-0000-4000-8000-000000000001" as JobId;

  expect(await jobsOn(db).find(id)).toBeUndefined();
  expect(await jobsOn(db).cancel(id)).toBeUndefined();
});
