import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createApiClient } from "./index.ts";
import { routesText } from "./routes-text.ts";

// Stands in for the API, so these tests need nothing running.
const fetchFromApi = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchFromApi);
});
afterEach(() => {
  vi.unstubAllGlobals();
  fetchFromApi.mockReset();
});

const api = createApiClient("http://api.test");
const KEY = "8a2f0a0e-6f0c-4c0e-9d5c-3c1c4a1b2c3d";

// What the client really sent.
function sent(): Request {
  const [request] = fetchFromApi.mock.calls[0] ?? [];
  if (!(request instanceof Request)) throw new Error("Nothing was sent.");
  return request;
}

test("asks the address it was given and hands back the answer", async () => {
  fetchFromApi.mockResolvedValue(Response.json({ status: "ok" }));

  const { data } = await api.GET("/health");

  expect(sent().url).toBe("http://api.test/health");
  expect(data).toEqual({ status: "ok" });
});

test("sends the key as a header and the name as the body", async () => {
  fetchFromApi.mockResolvedValue(
    Response.json({ id: KEY, name: "Acme" }, { status: 201 }),
  );

  const { data } = await api.POST("/v1/workspaces", {
    params: { header: { "idempotency-key": KEY } },
    body: { name: "Acme" },
  });

  expect(sent().method).toBe("POST");
  expect(sent().headers.get("idempotency-key")).toBe(KEY);
  expect(await sent().json()).toEqual({ name: "Acme" });
  expect(data?.name).toBe("Acme");
});

test("puts the page size and the bookmark in the address", async () => {
  const lastPage = { items: [], nextCursor: null };
  fetchFromApi.mockResolvedValue(Response.json(lastPage));

  const { data } = await api.GET("/v1/workspaces", {
    params: { query: { limit: 2, cursor: "abc" } },
  });

  expect(sent().url).toBe("http://api.test/v1/workspaces?limit=2&cursor=abc");
  expect(data).toEqual(lastPage);
});

test("hands back the API's problem when it says no", async () => {
  const problem = {
    type: "/problems/invalid-input",
    title: "Something in what you sent is not right.",
    status: 400,
  };
  fetchFromApi.mockResolvedValue(Response.json(problem, { status: 400 }));

  const { data, error } = await api.POST("/v1/workspaces", {
    params: { header: { "idempotency-key": KEY } },
    body: { name: "" },
  });

  expect(data).toBeUndefined();
  expect(error).toEqual(problem);
});

test("says which call got no answer", async () => {
  fetchFromApi.mockRejectedValue(new TypeError("fetch failed"));

  await expect(api.GET("/health")).rejects.toThrow(
    "GET http://api.test/health got no answer.",
  );
});

// This test is really run by the type check, not by Vitest.
// Each mistake below has a comment that says "expect an error on the next line".
// If the client ever accepts one of them, that comment itself becomes an error.
test("refuses what the API does not have, before anything runs", async () => {
  fetchFromApi.mockImplementation(async () => Response.json({}));

  // @ts-expect-error There is no such path.
  await api.GET("/helth");

  await api.POST("/v1/workspaces", {
    params: { header: { "idempotency-key": KEY } },
    // @ts-expect-error A new workspace has no field called "nam".
    body: { nam: "Acme" },
  });

  // @ts-expect-error The key is missing.
  await api.POST("/v1/workspaces", { body: { name: "Acme" } });

  const { data } = await api.GET("/health");
  // @ts-expect-error The answer has no field called "title".
  void data?.title;

  // Nothing stops these when the code runs. Only the types do.
  expect(fetchFromApi).toHaveBeenCalledTimes(4);
});

test("the types were made from the saved description", async () => {
  const saved = readFileSync(new URL("./routes.d.ts", import.meta.url), "utf8");

  expect(
    saved,
    "The description changed, but the types did not. Run: pnpm api:client",
  ).toBe(await routesText());
});
