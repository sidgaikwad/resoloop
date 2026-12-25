import { healthSchema } from "@resoloop/validators/api";
import Fastify from "fastify";
import { expect, test } from "vitest";
import { buildTestApp } from "../test-app.ts";
import { addDocs } from "./docs.ts";

test("describes the health route, with the shape of its answer", async () => {
  const app = await buildTestApp();

  const response = await app.inject("/docs/openapi.json");

  expect(response.json()).toMatchObject({
    paths: {
      "/health": {
        get: {
          summary: "Is the API alive?",
          responses: {
            200: {
              content: {
                "application/json": {
                  schema: { properties: { status: { enum: ["ok"] } } },
                },
              },
            },
          },
        },
      },
    },
  });
});

test("shows the documentation as a page", async () => {
  const app = await buildTestApp();

  const response = await app.inject("/docs/");

  expect(response.statusCode).toBe(200);
  expect(response.headers["content-type"]).toContain("text/html");
});

test("shows a route that is added straight on the app", async () => {
  const app = Fastify();
  await addDocs(app);
  app.get("/late", { schema: { response: { 200: healthSchema } } }, () => ({
    status: "ok",
  }));

  const response = await app.inject("/docs/openapi.json");

  expect(response.json()).toHaveProperty(["paths", "/late"]);
});

test("refuses a route that does not say what it sends back", async () => {
  const app = await buildTestApp();

  expect(() => app.get("/forgotten", () => ({}))).toThrow("GET /forgotten");
});

test("does not send the big docs program a second time", async () => {
  const app = await buildTestApp();

  const first = await app.inject("/docs/js/scalar.js");
  const again = await app.inject({
    url: "/docs/js/scalar.js",
    headers: { "if-none-match": first.headers.etag as string },
  });

  expect(first.body.length).toBeGreaterThan(1_000_000);
  expect(again.statusCode).toBe(304);
  expect(again.body).toBe("");
});
