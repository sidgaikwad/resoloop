import { randomUUID } from "node:crypto";
import type { Database } from "@resoloop/db/client";
import { idempotencyKeys } from "@resoloop/db/schema/idempotency-keys";
import { workspaces } from "@resoloop/db/schema/workspaces";
import { createTestDatabase } from "@resoloop/test-kit/database";
import { makeWorkspace } from "@resoloop/test-kit/factories";
import { afterAll, expect, test } from "vitest";
import { doOnce } from "./index.ts";

const testDatabase = await createTestDatabase();
const { db } = testDatabase;
afterAll(() => testDatabase.close());

const asked = { make: "a workspace", name: "Acme" };

test("does the work the first time, and only gives the answer again after that", async () => {
  const key = randomUUID();
  let times = 0;
  const work = async () => ({ made: ++times });

  const first = await doOnce(db, key, asked, work);
  const again = await doOnce(db, key, asked, work);

  expect(first).toEqual({
    ok: true,
    value: { answer: { made: 1 }, repeated: false },
  });
  expect(again).toEqual({
    ok: true,
    value: { answer: { made: 1 }, repeated: true },
  });
  expect(times).toBe(1);
});

test("does the work once when ten of the same request arrive together", async () => {
  const key = randomUUID();
  const before = await db.$count(workspaces);
  const work = (tx: Database) => makeWorkspace(tx).then(({ id }) => ({ id }));

  const all = await Promise.all(
    Array.from({ length: 10 }, () => doOnce(db, key, asked, work)),
  );

  const answers = all.map((result) => (result.ok ? result.value : undefined));
  expect(await db.$count(workspaces)).toBe(before + 1);
  expect(new Set(answers.map((answer) => answer?.answer.id)).size).toBe(1);
  expect(answers.filter((answer) => answer?.repeated)).toHaveLength(9);
});

test("refuses a key that comes back with a different request", async () => {
  const key = randomUUID();
  await doOnce(db, key, asked, async () => "done");

  const other = await doOnce(
    db,
    key,
    { ...asked, name: "Other" },
    async () => "done again",
  );

  expect(other).toEqual({ ok: false, error: "DIFFERENT_REQUEST" });
});

test("keeps nothing when the work fails, so the next try starts clean", async () => {
  const key = randomUUID();
  const before = await db.$count(workspaces);
  const breaks = async (tx: Database) => {
    await makeWorkspace(tx);
    throw new Error("the app died here");
  };

  await expect(doOnce(db, key, asked, breaks)).rejects.toThrow(
    "the app died here",
  );
  const retry = await doOnce(db, key, asked, async () => "done");

  // The workspace from the failed try is gone, together with the note about its key.
  expect(await db.$count(workspaces)).toBe(before);
  expect(retry).toEqual({
    ok: true,
    value: { answer: "done", repeated: false },
  });
  expect(await db.$count(idempotencyKeys)).toBeGreaterThan(0);
});
