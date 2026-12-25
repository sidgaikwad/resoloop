import { healthSchema } from "@resoloop/validators/api";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { askApi } from "./api-client";

// Stands in for the API, so this test needs nothing running.
const fetchFromApi = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchFromApi);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const noAnswer = { ok: false, error: { type: "/problems/no-answer" } };

test("gives you the answer in the shape you asked for", async () => {
  fetchFromApi.mockResolvedValue(Response.json({ status: "ok" }));

  expect(await askApi("/health", healthSchema)).toEqual({
    ok: true,
    value: { status: "ok" },
  });
});

test("gives you the API's own reason when it refuses", async () => {
  const error = { type: "/problems/not-found", title: "Nope.", status: 404 };
  fetchFromApi.mockResolvedValue(Response.json(error, { status: 404 }));

  expect(await askApi("/nope", healthSchema)).toEqual({ ok: false, error });
});

test("does not trust an answer in the wrong shape", async () => {
  fetchFromApi.mockResolvedValue(Response.json({ status: "maybe" }));

  expect(await askApi("/health", healthSchema)).toMatchObject(noAnswer);
});

test("gives a reason when the API is off", async () => {
  fetchFromApi.mockRejectedValue(new TypeError("fetch failed"));

  expect(await askApi("/health", healthSchema)).toMatchObject(noAnswer);
});

test("gives a reason when something in between sends a web page", async () => {
  fetchFromApi.mockResolvedValue(
    new Response("<h1>Bad gateway</h1>", { status: 502 }),
  );

  expect(await askApi("/health", healthSchema)).toMatchObject(noAnswer);
});
