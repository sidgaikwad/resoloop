import { setTimeout } from "node:timers/promises";
import { afterEach, expect, test, vi } from "vitest";
import { buildTestApp } from "../test-app.ts";

// The real API, so this also notices when nobody switches the warning on.
const app = await buildTestApp();
const warn = vi.spyOn(app.log, "warn");
afterEach(() => warn.mockClear());

// Keeps the thread busy the whole time, as a big calculation does.
function compute(milliseconds: number) {
  const end = performance.now() + milliseconds;
  while (performance.now() < end);
}

const hide = { schema: { hide: true } };
app.get("/computes", hide, () => {
  compute(400);
  return "done";
});
// The thread is free the whole time, as with a slow answer from the database.
app.get("/waits", hide, async () => {
  await setTimeout(400);
  return "done";
});

const address = await app.listen({ port: 0 });

test("says how long everyone waited for one that computes", async () => {
  await fetch(`${address}/computes`);

  await vi.waitFor(() => expect(warn).toHaveBeenCalled());
  expect(warn).toHaveBeenCalledTimes(1);
  const [details, message] = warn.mock.calls[0] as unknown[];
  expect(message).toBe("One piece of work kept everyone waiting.");
  // It took 400 ms, and the alarm was due up to 50 ms after it began.
  const { blockedFor } = details as { blockedFor: number };
  expect(blockedFor).toBeGreaterThanOrEqual(349);
});

test("says nothing about one that only waits", async () => {
  await fetch(`${address}/waits`);
  await setTimeout(100);

  expect(warn).not.toHaveBeenCalled();
});

test("stops looking when the API stops", async () => {
  await app.close();

  compute(400);
  await setTimeout(100);

  expect(warn).not.toHaveBeenCalled();
});
