import { expect, test } from "vitest";
import { buildTestApp } from "./test-app.ts";

test("says it is alive", async () => {
  const app = await buildTestApp();

  const response = await app.inject("/health");

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({ status: "ok" });
});

test("answers unknown addresses in our error format", async () => {
  const app = await buildTestApp();

  const response = await app.inject("/nope");

  expect(response.statusCode).toBe(404);
  expect(response.json()).toEqual({
    type: "/problems/not-found",
    title: "There is nothing at this address.",
    status: 404,
    detail: "Nothing here: GET /nope",
  });
});

test("never shows private details when something breaks", async () => {
  const app = await buildTestApp();
  app.get("/broken", { schema: { hide: true } }, async () => {
    throw new Error("could not reach the database at 10.0.0.5");
  });

  const response = await app.inject("/broken");

  expect(response.statusCode).toBe(500);
  expect(response.body).not.toContain("10.0.0.5");
  expect(response.json()).toMatchObject({ type: "/problems/internal" });
});
