import { notFound } from "next/navigation";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, askApi } from "./api-client";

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
const KEY = "8a2f0a0e-6f0c-4c0e-9d5c-3c1c4a1b2c3d";

test("gives you the answer, with the type of that route", async () => {
  fetchFromApi.mockResolvedValue(Response.json({ status: "ok" }));

  const health = await askApi(api.GET("/health"));

  expect(health).toEqual({ ok: true, value: { status: "ok" } });
  // This line passes the type check only because the route's type came along.
  if (health.ok) expect(health.value.status).toBe("ok");
});

test("gives you the API's own reason when it refuses", async () => {
  const error = {
    type: "/problems/invalid-input",
    title: "Something in what you sent is not right.",
    status: 400,
    fields: [{ field: "name", message: "Write a name." }],
  };
  fetchFromApi.mockResolvedValue(Response.json(error, { status: 400 }));

  const made = await askApi(
    api.POST("/v1/workspaces", {
      params: { header: { "idempotency-key": KEY } },
      body: { name: "" },
    }),
  );

  expect(made).toEqual({ ok: false, error });
});

test("gives a reason when the API is off", async () => {
  fetchFromApi.mockRejectedValue(new TypeError("fetch failed"));

  expect(await askApi(api.GET("/health"))).toMatchObject(noAnswer);
});

test("gives a reason when something in between sends a web page", async () => {
  fetchFromApi.mockResolvedValue(
    new Response("<h1>Bad gateway</h1>", { status: 502 }),
  );

  expect(await askApi(api.GET("/health"))).toMatchObject(noAnswer);
});

test("gives a reason when a yes is not JSON", async () => {
  fetchFromApi.mockResolvedValue(new Response("<h1>Hello</h1>"));

  expect(await askApi(api.GET("/health"))).toMatchObject(noAnswer);
});

test("hands the errors of Next.js back to Next.js", async () => {
  // Next.js stops a fetch with an error of its own while it builds a page ahead
  // of time. "Not found" is another of its errors, and one a test can make.
  fetchFromApi.mockImplementation(async () => notFound());

  await expect(askApi(api.GET("/health"))).rejects.toMatchObject({
    digest: expect.stringMatching(/^NEXT_/) as unknown,
  });
  expect(console.error).not.toHaveBeenCalled();
});
